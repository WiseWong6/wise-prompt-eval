import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/* =========================================================================
   HOSHIMI MART / rainy night miniature
   A single-file, fully procedural cel-shaded street corner.
   ========================================================================= */

const TAU = Math.PI * 2;
const BASE_HALF = 10.5;
const SIDEWALK_Y = 0.14;
const ROAD_Y = 0.045;
const STORE = {
  left: -4.2,
  right: 3.6,
  back: -6.0,
  front: 2.9,
  floor: 0.19,
  ceiling: 2.74,
  roof: 3.27,
};
const SIDE_ROAD = { left: 4.9, right: 8.6 };
const AWNING_Z = 4.28;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
function randRange(a, b) {
  return a + Math.random() * (b - a);
}

/* -------------------------------------------------------------------------
   Renderer / camera / controls
   ------------------------------------------------------------------------- */

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.91;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.domElement.setAttribute('aria-label', 'Interactive rainy night convenience store miniature');
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07101b, 0.0085);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.08, 140);
camera.position.set(19.65, 27.11, 27.14);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, -1.6, 0.2);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.58;
controls.zoomSpeed = 0.82;
controls.panSpeed = 0.62;
controls.screenSpacePanning = false;
controls.minDistance = 5.8;
controls.maxDistance = 50;
controls.minPolarAngle = 0.18;
controls.maxPolarAngle = 1.48;
controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.PAN,
};
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};
controls.enableAutoRotate = false;
controls.autoRotate = false;
controls.update();

const world = new THREE.Group();
scene.add(world);

/* -------------------------------------------------------------------------
   Cel materials and procedural texture atlases
   ------------------------------------------------------------------------- */

const GRADIENT_STEPS = 4;
const gradientData = new Uint8Array(GRADIENT_STEPS * 4);
[38, 102, 178, 255].forEach((v, i) => {
  gradientData[i * 4 + 0] = v;
  gradientData[i * 4 + 1] = v;
  gradientData[i * 4 + 2] = v;
  gradientData[i * 4 + 3] = 255;
});
const gradientMap = new THREE.DataTexture(gradientData, GRADIENT_STEPS, 1, THREE.RGBAFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.generateMipmaps = false;
gradientMap.needsUpdate = true;

const outlineMaterial = new THREE.LineBasicMaterial({
  color: 0x061018,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  toneMapped: false,
});

function toon(color, extra = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap,
    ...extra,
  });
}

const MAT = {
  cream: toon(0xeee4cd),
  warmWhite: toon(0xfbf1d8),
  wall: toon(0xd9d2bf),
  teal: toon(0x14545b),
  tealLight: toon(0x2d8a86),
  deepTeal: toon(0x082b36),
  ink: toon(0x101921),
  metal: toon(0x53616a),
  darkMetal: toon(0x25323b),
  concrete: toon(0x6e7a80),
  asphalt: toon(0x1b2732),
  orange: toon(0xf08a3f),
  red: toon(0xc5463c),
  green: toon(0x2d7d5c),
  paper: toon(0xe9e4d5),
  wood: toon(0x5e4436),
  brass: toon(0xb89458),
  skin: toon(0xf0d7b8),
};

const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

function canvasTexture(w, h, draw, { repeat = null, srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  }
  texture.needsUpdate = true;
  return texture;
}

function drawNoise(ctx, w, h, amount, alpha) {
  for (let i = 0; i < amount; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * alpha})`;
    ctx.fillRect(x, y, 1, 1);
  }
}

function dash(ctx, x1, y1, x2, y2, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

const tileTexture = canvasTexture(
  512,
  512,
  (ctx, w, h) => {
    ctx.fillStyle = '#8b9699';
    ctx.fillRect(0, 0, w, h);
    const n = 4;
    const s = w / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = 0.5 + Math.random() * 0.18;
        ctx.fillStyle = `rgba(${110 + v * 40},${120 + v * 40},${124 + v * 38},0.48)`;
        ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
      }
    }
    ctx.strokeStyle = 'rgba(40,51,56,0.48)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s, 0);
      ctx.lineTo(i * s, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * s);
      ctx.lineTo(w, i * s);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(220,238,235,0.18)';
    for (let i = 0; i < 40; i++) {
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  },
  { repeat: [5, 5] }
);

const tactileTexture = canvasTexture(
  256,
  256,
  (ctx, w, h) => {
    ctx.fillStyle = '#b9a45e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(70,62,31,0.18)';
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.beginPath();
        ctx.arc(34 + x * 64, 34 + y * 64, 17, 0, TAU);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(255,241,172,0.42)';
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.beginPath();
        ctx.arc(30 + x * 64, 30 + y * 64, 12, 0, TAU);
        ctx.fill();
      }
    }
  },
  { repeat: [1, 1] }
);

const manholeTexture = canvasTexture(512, 512, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.fillStyle = '#26343b';
  ctx.beginPath();
  ctx.arc(0, 0, 244, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#7e8b87';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, 228, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(151,167,160,0.6)';
  ctx.lineWidth = 5;
  for (let r = 38; r < 215; r += 37) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(102,120,117,0.6)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 55, Math.sin(a) * 55);
    ctx.lineTo(Math.cos(a) * 216, Math.sin(a) * 216);
    ctx.stroke();
  }
  ctx.fillStyle = '#657371';
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#b4c1bb';
  ctx.font = 'bold 32px "Hiragino Sans", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('星見町', 0, -4);
  ctx.font = '16px "Arial", sans-serif';
  ctx.fillText('HOSHIMI', 0, 25);
});

const grateTexture = canvasTexture(
  512,
  128,
  (ctx, w, h) => {
    ctx.fillStyle = '#131c20';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3f4d50';
    ctx.lineWidth = 6;
    for (let x = 8; x < w; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(176,194,190,0.38)';
    ctx.lineWidth = 2;
    for (let x = 8; x < w; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x + 2, 0);
      ctx.lineTo(x + 2, h);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 9, w, 4);
  },
  { repeat: [3, 1] }
);

function makeGlowTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.16, 'rgba(255,255,255,0.62)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.21)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

const glowTexture = makeGlowTexture();

const shadowTexture = canvasTexture(256, 256, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.8)');
  g.addColorStop(0.52, 'rgba(0,0,0,0.38)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});

const rainGlassTexture = canvasTexture(512, 512, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 100; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 12 + Math.random() * 86;
    const a = 0.05 + Math.random() * 0.19;
    ctx.strokeStyle = `rgba(213,242,255,${a})`;
    ctx.lineWidth = 0.7 + Math.random() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 1, y + len * 0.35, x + 2, y + len * 0.7, x, y + len);
    ctx.stroke();
  }
  for (let i = 0; i < 130; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 0.5 + Math.random() * 2.1;
    const a = 0.08 + Math.random() * 0.26;
    ctx.fillStyle = `rgba(225,248,255,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}, { repeat: [2.5, 1] });

const welcomeMatTexture = canvasTexture(512, 256, (ctx, w, h) => {
  ctx.fillStyle = '#273a39';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(154,181,169,0.6)';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.fillStyle = '#d7e5d7';
  ctx.font = 'bold 45px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WELCOME', w / 2, h / 2 - 10);
  ctx.font = '21px "Arial", sans-serif';
  ctx.fillStyle = '#8ec6bc';
  ctx.fillText('HOSHIMI MART', w / 2, h / 2 + 37);
});

function signTexture(width, height, painter) {
  return canvasTexture(width, height, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    painter(ctx, w, h);
  });
}

const frontSignTexture = signTexture(2048, 380, (ctx, w, h) => {
  ctx.fillStyle = '#f4ecd9';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#173e40';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = '#ec8a43';
  ctx.fillRect(0, h - 36, w, 36);
  ctx.fillStyle = '#2aad87';
  ctx.fillRect(0, h - 53, w, 10);
  ctx.fillStyle = '#15373b';
  ctx.font = '900 152px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOSHIMI', 88, 164);
  ctx.fillStyle = '#e2762f';
  ctx.font = '900 146px "Arial Black", "Arial", sans-serif';
  ctx.fillText('MART', 850, 164);
  ctx.fillStyle = '#1d5a56';
  ctx.font = '600 50px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('ほしみマート', 92, 287);
  ctx.fillStyle = '#16383a';
  ctx.fillRect(1558, 92, 390, 122);
  ctx.fillStyle = '#f3e8c9';
  ctx.font = '900 94px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('24H', 1753, 155);
  ctx.fillStyle = '#1c4f4d';
  ctx.font = '700 35px "Arial", sans-serif';
  ctx.fillText('OPEN EVERY DAY', 1753, 257);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#e8772d' : '#2aae89';
    ctx.fillRect(1290 + i * 30, 292, 18, 22);
  }
});

const sideSignTexture = signTexture(1800, 260, (ctx, w, h) => {
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#153a3d';
  ctx.fillRect(0, 0, w, 26);
  ctx.fillStyle = '#e47c32';
  ctx.fillRect(0, h - 26, w, 26);
  ctx.fillStyle = '#163b3d';
  ctx.font = '900 116px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOSHIMI MART', 58, h / 2 + 2);
  ctx.fillStyle = '#247d6a';
  ctx.font = '700 44px "Arial", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('24H / COFFEE / ATM', w - 62, h / 2 + 5);
});

const verticalSignTexture = signTexture(420, 1400, (ctx, w, h) => {
  ctx.fillStyle = '#f3ead5';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#173e40';
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = '#2aab86';
  ctx.fillRect(0, 58, w, 18);
  ctx.fillStyle = '#e67d32';
  ctx.fillRect(0, h - 46, w, 46);
  ctx.fillStyle = '#163a3c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 165px "Arial Black", "Arial", sans-serif';
  ctx.fillText('24', w / 2, 250);
  ctx.fillStyle = '#e4772e';
  ctx.font = '900 155px "Arial Black", "Arial", sans-serif';
  ctx.fillText('H', w / 2, 430);
  ctx.fillStyle = '#1c6962';
  ctx.font = '900 126px "Arial Black", "Arial", sans-serif';
  ctx.fillText('MART', w / 2, 620);
  ctx.save();
  ctx.translate(w / 2, 862);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#1b3e40';
  ctx.font = '700 58px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('星見マート', 0, 0);
  ctx.restore();
  ctx.fillStyle = '#153a3c';
  ctx.font = '700 42px "Arial", sans-serif';
  ctx.fillText('OPEN', w / 2, 1090);
  ctx.fillText('24 HOURS', w / 2, 1140);
  ctx.fillStyle = '#ec8b46';
  ctx.beginPath();
  ctx.arc(w / 2, 1260, 48, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f7efdb';
  ctx.font = '900 45px "Arial", sans-serif';
  ctx.fillText('24', w / 2, 1262);
});

const verticalSideTexture = signTexture(420, 1400, (ctx, w, h) => {
  ctx.fillStyle = '#163b3e';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ef8a41';
  ctx.fillRect(0, 0, 44, h);
  ctx.fillStyle = '#f5ecd9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 152px "Arial Black", "Arial", sans-serif';
  ctx.save();
  ctx.translate(w / 2 + 20, h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('HOSHIMI  MART', 0, 0);
  ctx.restore();
  ctx.fillStyle = '#78d6c0';
  ctx.font = '700 44px "Arial", sans-serif';
  ctx.save();
  ctx.translate(w / 2 + 20, h - 170);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('RAINY NIGHT / OPEN', 0, 0);
  ctx.restore();
});

const vendingTexture = signTexture(640, 1120, (ctx, w, h) => {
  ctx.fillStyle = '#e9e2d1';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#c7463d';
  ctx.fillRect(0, 0, w, 148);
  ctx.fillStyle = '#f7efdb';
  ctx.font = '900 57px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DRINK', 32, 65);
  ctx.font = '700 30px "Arial", sans-serif';
  ctx.fillText('COLD / HOT', 34, 117);
  ctx.fillStyle = '#15343a';
  ctx.fillRect(28, 176, w - 56, 570);
  const canColors = ['#e78c3d', '#4eb8a7', '#d7e5d8', '#b34d4c', '#5f9ac3', '#e3bd4e'];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const x = 48 + col * 110;
      const y = 198 + row * 132;
      ctx.fillStyle = canColors[(row * 5 + col) % canColors.length];
      ctx.beginPath();
      ctx.roundRect(x, y, 70, 102, 12);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.fillRect(x + 10, y + 12, 50, 10);
      ctx.fillStyle = 'rgba(7,24,28,0.24)';
      ctx.fillRect(x + 10, y + 82, 50, 6);
      ctx.fillStyle = '#f1e8d2';
      ctx.fillRect(x + 74, y + 96, 18, 6);
    }
  }
  ctx.fillStyle = '#21363d';
  ctx.fillRect(24, 772, w - 48, 78);
  ctx.fillStyle = '#72d1c1';
  ctx.font = '700 26px "Arial", sans-serif';
  ctx.fillText('SELECT  /  IC', 48, 812);
  ctx.fillStyle = '#d9d1bd';
  ctx.fillRect(28, 884, w - 56, 162);
  ctx.fillStyle = '#303c40';
  ctx.fillRect(56, 920, 160, 26);
  ctx.fillRect(56, 970, 220, 20);
  ctx.fillStyle = '#161d20';
  ctx.fillRect(470, 912, 100, 16);
  ctx.fillRect(470, 944, 100, 16);
  ctx.fillStyle = '#f0a94f';
  ctx.beginPath();
  ctx.arc(548, 1010, 23, 0, TAU);
  ctx.fill();
});

const boardTexture = canvasTexture(768, 512, (ctx, w, h) => {
  ctx.fillStyle = '#6f5542';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#9b7a5f';
  ctx.fillRect(18, 18, w - 36, h - 36);
  ctx.fillStyle = '#c8b99d';
  ctx.fillRect(32, 32, w - 64, h - 64);
  const notes = [
    [58, 60, 210, 160, '#f4edd9'],
    [294, 54, 170, 130, '#e7d7c1'],
    [492, 70, 210, 180, '#f6f0df'],
    [76, 258, 220, 194, '#e7e1cf'],
    [330, 216, 240, 240, '#f4e8cf'],
  ];
  notes.forEach(([x, y, nw, nh, col], i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i - 2) * 0.016);
    ctx.fillStyle = col;
    ctx.fillRect(0, 0, nw, nh);
    ctx.fillStyle = i % 2 ? '#6a5b50' : '#384e50';
    ctx.fillRect(16, 18, nw * 0.62, 12);
    ctx.fillRect(16, 40, nw * 0.42, 7);
    ctx.fillStyle = 'rgba(50,55,54,0.35)';
    for (let l = 0; l < 5; l++) ctx.fillRect(16, 72 + l * 18, nw - 32, 4);
    if (i === 2) {
      ctx.fillStyle = '#b85a49';
      ctx.beginPath();
      ctx.arc(nw / 2, 95, 42, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f5e7c6';
      ctx.font = 'bold 30px "Arial", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('24', nw / 2, 95);
    }
    ctx.restore();
  });
});

const streetNameTexture = signTexture(768, 210, (ctx, w, h) => {
  ctx.fillStyle = '#1b5476';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#e6edf0';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = '#f0f4f3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 76px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('星見町 二丁目', w / 2, 78);
  ctx.font = '700 36px "Arial", sans-serif';
  ctx.fillText('HOSHIMI 2-CHOME', w / 2, 148);
  ctx.fillStyle = '#78c8c8';
  ctx.fillRect(60, 182, w - 120, 5);
});

const busStopTexture = signTexture(512, 300, (ctx, w, h) => {
  ctx.fillStyle = '#eae5d5';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#287d78';
  ctx.fillRect(0, 0, w, 86);
  ctx.fillStyle = '#f5edda';
  ctx.font = '700 40px "Hiragino Sans", "Arial", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('星見町', 28, 44);
  ctx.fillStyle = '#325055';
  ctx.font = '700 32px "Arial", sans-serif';
  ctx.fillText('BUS STOP', 28, 132);
  ctx.font = '22px "Arial", sans-serif';
  ctx.fillText('HOSHIMI 2', 28, 176);
  ctx.fillStyle = '#e8793b';
  ctx.beginPath();
  ctx.arc(w - 72, 204, 38, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f7efdc';
  ctx.font = '900 28px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('B', w - 72, 205);
});

function makePosterTexture(kind) {
  return canvasTexture(512, 720, (ctx, w, h) => {
    if (kind === 'coffee') {
      ctx.fillStyle = '#f8edd9';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#7b3f2b';
      ctx.fillRect(0, 0, w, 86);
      ctx.fillStyle = '#f9efdd';
      ctx.textAlign = 'center';
      ctx.font = '900 48px "Arial Black", "Arial", sans-serif';
      ctx.fillText('HOT COFFEE', w / 2, 58);
      ctx.fillStyle = '#4a2a22';
      ctx.beginPath();
      ctx.ellipse(w / 2, 370, 142, 112, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f6e2be';
      ctx.beginPath();
      ctx.ellipse(w / 2, 344, 140, 88, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#7a3b26';
      ctx.beginPath();
      ctx.ellipse(w / 2, 345, 120, 68, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#f3e5ce';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.arc(w / 2 + 158, 395, 58, -1.1, 1.8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(225,207,177,0.8)';
      ctx.lineWidth = 7;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 - 58 + i * 58, 250);
        ctx.bezierCurveTo(w / 2 - 88 + i * 58, 208, w / 2 - 24 + i * 58, 170, w / 2 - 52 + i * 58, 126);
        ctx.stroke();
      }
      ctx.fillStyle = '#7d3a26';
      ctx.font = '900 72px "Arial Black", "Arial", sans-serif';
      ctx.fillText('¥120', w / 2, 600);
      ctx.fillStyle = '#dd8244';
      ctx.font = '700 30px "Hiragino Sans", "Arial", sans-serif';
      ctx.fillText('あったか ほっと', w / 2, 666);
    } else if (kind === 'ice') {
      ctx.fillStyle = '#d5edf2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2c6e80';
      ctx.fillRect(0, 0, w, 92);
      ctx.fillStyle = '#f3f3e7';
      ctx.font = '900 54px "Arial Black", "Arial", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ICE CREAM', w / 2, 62);
      ctx.fillStyle = '#f5d7a1';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(w / 2 - 130 + i * 130, 250, 75, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#c56b57';
      ctx.beginPath();
      ctx.moveTo(w / 2 - 120, 300);
      ctx.lineTo(w / 2 + 120, 300);
      ctx.lineTo(w / 2, 590);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f3e9d3';
      ctx.font = '900 54px "Arial Black", "Arial", sans-serif';
      ctx.fillText('COLD', w / 2, 385);
      ctx.fillStyle = '#2c6e80';
      ctx.font = '700 30px "Hiragino Sans", "Arial", sans-serif';
      ctx.fillText('ひんやり 新発売', w / 2, 660);
    } else {
      ctx.fillStyle = '#eadfc9';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1e4f50';
      ctx.fillRect(0, 0, w, 80);
      ctx.fillStyle = '#f4ecd9';
      ctx.font = '900 42px "Arial Black", "Arial", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HOSHIMI', w / 2, 54);
      ctx.fillStyle = '#d97838';
      ctx.beginPath();
      ctx.arc(w / 2, 300, 138, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f5eacc';
      ctx.font = '900 88px "Arial Black", "Arial", sans-serif';
      ctx.fillText('NEW', w / 2, 320);
      ctx.fillStyle = '#345a5c';
      ctx.font = '700 34px "Hiragino Sans", "Arial", sans-serif';
      ctx.fillText('おにぎり 100円', w / 2, 540);
      ctx.font = '24px "Arial", sans-serif';
      ctx.fillText('FRESH EVERY MORNING', w / 2, 592);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#f3c57e', '#e78552', '#6e9a72'][i];
        ctx.beginPath();
        ctx.arc(150 + i * 106, 455, 34, 0, TAU);
        ctx.fill();
      }
    }
  });
}

const posterCoffee = makePosterTexture('coffee');
const posterIce = makePosterTexture('ice');
const posterNew = makePosterTexture('new');

const nameplateTexture = canvasTexture(1200, 190, (ctx, w, h) => {
  ctx.fillStyle = '#1a262c';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#aa8953';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = '#c9ac74';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 50px "Arial", sans-serif';
  ctx.fillText('HOSHIMI MART', w / 2, 66);
  ctx.fillStyle = '#8d7752';
  ctx.font = '500 26px "Arial", sans-serif';
  ctx.fillText('RAINY NIGHT  /  NO. 03  /  COLLECTOR’S EDITION', w / 2, 126);
  ctx.fillStyle = '#b39561';
  ctx.beginPath();
  ctx.arc(46, h / 2, 8, 0, TAU);
  ctx.arc(w - 46, h / 2, 8, 0, TAU);
  ctx.fill();
});

const priceStripTexture = canvasTexture(512, 64, (ctx, w, h) => {
  ctx.fillStyle = '#f1e9d8';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#267d6c';
  ctx.fillRect(0, 0, 110, h);
  ctx.fillStyle = '#f7efdc';
  ctx.font = '700 30px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEW', 55, h / 2);
  ctx.fillStyle = '#333f3f';
  ctx.font = '700 28px "Arial", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('¥ 128   ¥ 158   ¥ 198', 132, h / 2);
});

const magazineTextures = [];
for (let i = 0; i < 6; i++) {
  magazineTextures.push(canvasTexture(320, 440, (ctx, w, h) => {
    const palettes = [
      ['#e7dfcb', '#cf5b46', '#315a66'],
      ['#e4e8dd', '#3e7f72', '#d88f48'],
      ['#f1e6c9', '#38536d', '#c85450'],
      ['#d9e5df', '#d77a42', '#354b57'],
      ['#ede1d0', '#517887', '#ddb34f'],
      ['#e6d9c5', '#a34f47', '#2f6463'],
    ];
    const [bg, accent, dark] = palettes[i];
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 68);
    ctx.fillStyle = dark;
    ctx.font = '900 52px "Arial Black", "Arial", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(['CITY', 'WALK', 'LIFE', 'HOME', 'CAFE', 'RAIN'][i], 20, 52);
    ctx.fillStyle = dark;
    ctx.fillRect(20, 96, w - 40, 230);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(w / 2, 208, 72, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillRect(38, 352, w - 76, 10);
    ctx.fillRect(38, 378, w - 130, 8);
    ctx.fillStyle = dark;
    ctx.font = '700 22px "Arial", sans-serif';
    ctx.fillText(['TOKYO NIGHTS', 'A SMALL WALK', 'SLOW WEEKEND', 'ROOM & LIGHT', 'COFFEE TIME', 'AFTER THE RAIN'][i], 24, 422);
  }, { srgb: true }));
}

/* -------------------------------------------------------------------------
   Small scene helpers
   ------------------------------------------------------------------------- */

function addOutline(mesh, threshold = 24, opacity = 0.72) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({
      color: 0x061018,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    })
  );
  line.renderOrder = 3;
  mesh.add(line);
  return line;
}

function box(w, h, d, material, x = 0, y = 0, z = 0, { outline = false, threshold = 24, rx = 0, ry = 0, rz = 0, parent = world, cast = false, receive = false } = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  if (outline) addOutline(mesh, threshold);
  return mesh;
}

function cyl(rTop, rBottom, h, seg, material, x, y, z, { outline = false, rx = 0, ry = 0, rz = 0, parent = world } = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  if (outline) addOutline(mesh, 35, 0.45);
  return mesh;
}

function plane(w, h, material, x, y, z, { rx = 0, ry = 0, rz = 0, parent = world, renderOrder = 0 } = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.renderOrder = renderOrder;
  parent.add(mesh);
  return mesh;
}

function sprite(tex, color, x, y, z, sx, sy, opacity = 0.4, parent = world) {
  const material = new THREE.SpriteMaterial({
    map: tex,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const s = new THREE.Sprite(material);
  s.position.set(x, y, z);
  s.scale.set(sx, sy, 1);
  s.renderOrder = 5;
  parent.add(s);
  return s;
}

function addContactShadow(x, z, w, d, opacity = 0.46, y = SIDEWALK_Y + 0.008, parent = world) {
  const material = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity,
    color: 0x000000,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = plane(w, d, material, x, y, z, { rx: -Math.PI / 2, parent, renderOrder: 1 });
  return mesh;
}

function addLightPool(x, z, w, d, color, opacity = 0.25, y = SIDEWALK_Y + 0.006, tex = glowTexture) {
  const material = new THREE.MeshBasicMaterial({
    map: tex,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  return plane(w, d, material, x, y, z, { rx: -Math.PI / 2, renderOrder: 2 });
}

function tubeBetween(a, b, radius, material, seg = 5, parent = world) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 8, 1);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

function addDecalPlane(tex, w, h, x, y, z, { ry = 0, rx = 0, opacity = 1, color = 0xffffff, parent = world, blending = THREE.NormalBlending, renderOrder = 2 } = {}) {
  const material = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    color,
    depthWrite: false,
    blending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  return plane(w, h, material, x, y, z, { rx, ry, parent, renderOrder });
}

/* -------------------------------------------------------------------------
   Reflection render target
   ------------------------------------------------------------------------- */

const reflectionTarget = new THREE.WebGLRenderTarget(640, 400, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
  depthBuffer: true,
  stencilBuffer: false,
});
reflectionTarget.texture.colorSpace = THREE.SRGBColorSpace;
const reflectionMatrix = new THREE.Matrix4();
const mirrorCamera = new THREE.PerspectiveCamera();
const reflectorPlanePosition = new THREE.Vector3(0, ROAD_Y, 0);
const reflectorNormal = new THREE.Vector3(0, 1, 0);
const mirrorLook = new THREE.Vector3();
const mirrorView = new THREE.Vector3();
const mirrorTarget = new THREE.Vector3();
const mirrorRotation = new THREE.Matrix4();
const tmpSize = new THREE.Vector2();
const reflectionExclude = [];

function updateReflectionCamera() {
  camera.updateMatrixWorld();
  mirrorRotation.extractRotation(camera.matrixWorld);
  mirrorView.copy(reflectorPlanePosition).sub(camera.position);
  mirrorView.reflect(reflectorNormal).negate().add(reflectorPlanePosition);
  mirrorLook.set(0, 0, -1).applyMatrix4(mirrorRotation).add(camera.position);
  mirrorTarget.copy(reflectorPlanePosition).sub(mirrorLook);
  mirrorTarget.reflect(reflectorNormal).negate().add(reflectorPlanePosition);
  mirrorCamera.position.copy(mirrorView);
  mirrorCamera.up.set(0, 1, 0).applyMatrix4(mirrorRotation).reflect(reflectorNormal);
  mirrorCamera.lookAt(mirrorTarget);
  mirrorCamera.near = camera.near;
  mirrorCamera.far = camera.far;
  mirrorCamera.updateMatrixWorld();
  mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
  reflectionMatrix.set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0
  );
  reflectionMatrix.multiply(mirrorCamera.projectionMatrix);
  reflectionMatrix.multiply(mirrorCamera.matrixWorldInverse);
}

function resizeReflection() {
  renderer.getDrawingBufferSize(tmpSize);
  const w = clamp(Math.floor(tmpSize.x * 0.46), 320, 900);
  const h = clamp(Math.floor(tmpSize.y * 0.46), 200, 560);
  reflectionTarget.setSize(w, h);
}

/* -------------------------------------------------------------------------
   The plinth: chamfered collector's base
   ------------------------------------------------------------------------- */

function chamferShape(half, cut) {
  const shape = new THREE.Shape();
  shape.moveTo(-half + cut, -half);
  shape.lineTo(half - cut, -half);
  shape.lineTo(half, -half + cut);
  shape.lineTo(half, half - cut);
  shape.lineTo(half - cut, half);
  shape.lineTo(-half + cut, half);
  shape.lineTo(-half, half - cut);
  shape.lineTo(-half, -half + cut);
  shape.closePath();
  return shape;
}

const baseShape = chamferShape(BASE_HALF, 0.72);
const baseGeometry = new THREE.ExtrudeGeometry(baseShape, {
  depth: 1.02,
  bevelEnabled: true,
  bevelSegments: 2,
  bevelSize: 0.17,
  bevelThickness: 0.17,
  curveSegments: 2,
});
baseGeometry.rotateX(-Math.PI / 2);
baseGeometry.computeBoundingBox();
baseGeometry.translate(0, -baseGeometry.boundingBox.max.y, 0);
const base = new THREE.Mesh(baseGeometry, toon(0x18242e));
base.position.y = -0.01;
world.add(base);
addOutline(base, 26, 0.7);
reflectionExclude.push(base);

const rimShape = chamferShape(10.36, 0.67);
const rimGeometry = new THREE.ShapeGeometry(rimShape);
rimGeometry.rotateX(-Math.PI / 2);
const rim = new THREE.Mesh(rimGeometry, toon(0x22313b));
rim.position.y = 0.008;
world.add(rim);

// Gold pinstripe around the collector's plinth
const trimShape = chamferShape(10.664, 0.75);
const trimPoints = trimShape.getPoints(2);
const edgePoints = [];
for (let i = 0; i < trimPoints.length; i++) {
  const p = trimPoints[i];
  edgePoints.push(new THREE.Vector3(p.x, -0.56, -p.y));
}
const edgeLine = new THREE.LineLoop(
  new THREE.BufferGeometry().setFromPoints(edgePoints),
  new THREE.LineBasicMaterial({ color: 0x9c7e4d, transparent: true, opacity: 0.55, toneMapped: false })
);
world.add(edgeLine);

// Nameplate on the front face
const nameplateMat = new THREE.MeshBasicMaterial({ map: nameplateTexture, toneMapped: false });
const nameplate = plane(4.3, 0.68, nameplateMat, 0, -0.56, 10.674, { renderOrder: 2 });
nameplate.material.polygonOffset = true;
nameplate.material.polygonOffsetFactor = -2;
const plateScrews = new THREE.Group();
for (const sx of [-2.02, 2.02]) {
  const s = cyl(0.035, 0.035, 0.03, 8, MAT.brass, sx, -0.56, 10.692, { rx: Math.PI / 2, parent: plateScrews });
  s.material = MAT.brass;
}
world.add(plateScrews);
reflectionExclude.push(rim, edgeLine, nameplate, plateScrews);

/* -------------------------------------------------------------------------
   Ground / roads / sidewalks
   ------------------------------------------------------------------------- */

const groundShape = chamferShape(10.34, 0.68);
const groundGeometry = new THREE.ShapeGeometry(groundShape);
groundGeometry.rotateX(-Math.PI / 2);

const groundUniforms = {
  uTime: { value: 0 },
  uReflection: { value: reflectionTarget.texture },
  uTextureMatrix: { value: reflectionMatrix },
};
const groundMaterial = new THREE.ShaderMaterial({
  uniforms: groundUniforms,
  vertexShader: /* glsl */ `
    uniform mat4 uTextureMatrix;
    varying vec3 vWorld;
    varying vec4 vReflectUv;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vReflectUv = uTextureMatrix * wp;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform sampler2D uReflection;
    varying vec3 vWorld;
    varying vec4 vReflectUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float noise21(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      vec2 p = vWorld.xz;
      float grain = noise21(p * 7.0) * 0.48 + noise21(p * 23.0) * 0.28 + noise21(p * 61.0) * 0.12;
      float broad = noise21(p * 0.37 + 3.4);
      float puddleField = noise21(p * 0.5 + 11.0) * 0.55 + noise21(p * 1.35 + 4.0) * 0.25;
      float puddle = smoothstep(0.5, 0.69, puddleField + broad * 0.14);
      vec3 asphalt = mix(vec3(0.055, 0.078, 0.102), vec3(0.115, 0.145, 0.166), grain);
      asphalt *= mix(0.85, 1.08, broad);

      vec2 wobble = vec2(
        sin(p.y * 1.8 + uTime * 0.45) + noise21(p * 2.7 - uTime * 0.05),
        cos(p.x * 2.2 - uTime * 0.32) + noise21(p * 3.4 + uTime * 0.04)
      ) * 0.0045;
      vec4 ruv = vReflectUv;
      ruv.xy += wobble * ruv.w;
      vec3 reflection = texture2DProj(uReflection, ruv).rgb;
      reflection = floor(reflection * 18.0 + 0.5) / 18.0;
      float wet = 0.22 + puddle * 0.66;
      vec3 wetColor = reflection * vec3(0.43, 0.6, 0.78);
      vec3 col = asphalt;
      col = mix(col, wetColor, wet * 0.65);
      col += reflection * puddle * 0.11;
      col = mix(col, vec3(0.025, 0.047, 0.063), smoothstep(0.24, 0.7, puddle) * 0.22);
      float speck = smoothstep(0.93, 1.0, noise21(p * 90.0 + uTime * 0.03));
      col += vec3(0.22, 0.32, 0.38) * speck * 0.24;
      col *= 0.94;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.position.y = ROAD_Y;
ground.name = 'wet-ground';
world.add(ground);

// Road base under the reflective plane, so the cut edge reads as solid
const roadUnder = new THREE.Mesh(
  new THREE.ShapeGeometry(chamferShape(10.34, 0.68)),
  new THREE.MeshBasicMaterial({ color: 0x0b1118 })
);
roadUnder.rotation.x = -Math.PI / 2;
roadUnder.position.y = 0.035;
world.add(roadUnder);

reflectionExclude.push(ground, roadUnder);

const sidewalkSideMaterial = toon(0x66716f);

function sidewalkSlab(x, z, w, d) {
  const g = new THREE.Group();
  const body = box(w, 0.14, d, sidewalkSideMaterial, 0, 0.07, 0, { parent: g, outline: false });
  body.castShadow = false;
  const tex = tileTexture.clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(1, w / 1.75), Math.max(1, d / 1.75));
  tex.needsUpdate = true;
  const mat = toon(0xffffff, { map: tex, color: 0xa7b0ad });
  const top = plane(w, d, mat, 0, 0.141, 0, { rx: -Math.PI / 2, parent: g });
  g.position.set(x, 0, z);
  world.add(g);
  return g;
}

const frontWalk = sidewalkSlab(-2.55, 3.88, 14.9, 2.04);
const sideWalk = sidewalkSlab(4.24, -0.72, 1.3, 11.22);
const farSideWalk = sidewalkSlab(9.30, -2.50, 1.30, 14.80);
const farFrontWalk = sidewalkSlab(-0.55, 10.07, 18.30, 0.42);
const farCornerWalk = sidewalkSlab(9.32, 7.45, 1.35, 5.10);

// curb trim
box(14.9, 0.055, 0.08, toon(0x38484c), -2.55, 0.115, 4.9, { outline: false });
box(0.08, 0.055, 11.22, toon(0x38484c), 4.89, 0.115, -0.72, { outline: false });
box(1.30, 0.055, 0.08, toon(0x38484c), 9.30, 0.115, 4.9, { outline: false });
box(0.08, 0.055, 14.80, toon(0x38484c), 8.65, 0.115, -2.50, { outline: false });
box(18.30, 0.055, 0.08, toon(0x38484c), -0.55, 0.115, 9.86, { outline: false });

// tactile paving towards the crossing
addDecalPlane(tactileTexture, 0.36, 3.0, 2.95, 0.146, 3.38, { rx: -Math.PI / 2, opacity: 0.9, renderOrder: 3 });
addDecalPlane(tactileTexture, 0.36, 1.8, 4.57, 0.146, 2.1, { rx: -Math.PI / 2, ry: 0, opacity: 0.8, renderOrder: 3 });

// crosswalk stripes: main street
const whitePaint = new THREE.MeshBasicMaterial({ color: 0xcfd8d3, transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false });
for (let i = 0; i < 8; i++) {
  const z = 5.35 + i * 0.58;
  const stripe = plane(3.45, 0.37, whitePaint, 3.02, ROAD_Y + 0.012, z, { rx: -Math.PI / 2, renderOrder: 4 });
  stripe.material = whitePaint;
}
// crossing over the side street
for (let i = 0; i < 7; i++) {
  const x = 5.15 + i * 0.5;
  plane(0.32, 2.1, whitePaint, x, ROAD_Y + 0.012, 2.35, { rx: -Math.PI / 2, renderOrder: 4 });
}
// stop lines and lane dashes
plane(3.4, 0.16, whitePaint, -5.6, ROAD_Y + 0.012, 9.35, { rx: -Math.PI / 2, renderOrder: 4 });
for (let i = 0; i < 7; i++) {
  plane(0.95, 0.11, whitePaint, -9.6 + i * 1.35, ROAD_Y + 0.012, 8.15, { rx: -Math.PI / 2, renderOrder: 4 });
}
for (let i = 0; i < 6; i++) {
  plane(0.11, 0.95, whitePaint, 6.75, ROAD_Y + 0.012, -9.4 + i * 1.6, { rx: -Math.PI / 2, renderOrder: 4 });
}

// parking bay along side street
const parkingLine = new THREE.MeshBasicMaterial({ color: 0xb8c8c2, transparent: true, opacity: 0.65, depthWrite: false, toneMapped: false });
for (let i = 0; i < 3; i++) {
  plane(0.11, 3.1, parkingLine, 6.72 + i * 1.38, ROAD_Y + 0.011, -5.25, { rx: -Math.PI / 2, renderOrder: 4 });
}
plane(2.9, 0.12, parkingLine, 7.8, ROAD_Y + 0.011, -6.78, { rx: -Math.PI / 2, renderOrder: 4 });

// gutters and drains
const gutterMat = toon(0x1d282c);
box(14.6, 0.018, 0.22, gutterMat, -2.4, 0.056, 4.78);
box(0.22, 0.018, 11.0, gutterMat, 4.78, 0.056, -0.7);
for (const [x, z, ry] of [[-7.2, 4.78, 0], [-1.5, 4.78, 0], [3.1, 4.78, 0], [4.78, -4.8, Math.PI / 2], [4.78, 0.4, Math.PI / 2]]) {
  const m = new THREE.MeshBasicMaterial({ map: grateTexture, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: true });
  plane(0.8, 0.2, m, x, 0.069, z, { rx: -Math.PI / 2, rz: ry, renderOrder: 4 });
}

function manhole(x, z, r = 0.55) {
  const mat = new THREE.MeshBasicMaterial({ map: manholeTexture, transparent: true, depthWrite: false, toneMapped: false });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, ROAD_Y + 0.016, z);
  m.renderOrder = 4;
  world.add(m);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.94, 0.018, 5, 40),
    toon(0x3e4a4d)
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, ROAD_Y + 0.018, z);
  world.add(ring);
  return m;
}
manhole(0.25, 6.8, 0.5);
manhole(7.35, 0.2, 0.42);

// Puddles: irregular, gently animated water discs
const puddleUniforms = {
  uTime: { value: 0 },
  uReflection: { value: reflectionTarget.texture },
  uTextureMatrix: { value: reflectionMatrix },
};
const puddleMaterial = new THREE.ShaderMaterial({
  uniforms: puddleUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vWorld;
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float ringAt(vec2 uv, vec2 c, float phase) {
      float d = length(uv - c);
      float r = mix(0.01, 0.44, phase);
      float band = smoothstep(0.018, 0.0, abs(d - r));
      float band2 = smoothstep(0.009, 0.0, abs(d - r * 0.68)) * 0.45;
      return (band + band2) * (1.0 - phase);
    }
    void main() {
      vec2 uv = vUv * 2.0 - 1.0;
      float r = length(uv);
      float edge = smoothstep(1.0, 0.7, r) * smoothstep(0.0, 0.15, r + 0.05);
      float a = edge * 0.15;
      float phase1 = fract(uTime * 0.42);
      float phase2 = fract(uTime * 0.42 + 0.46);
      float phase3 = fract(uTime * 0.31 + 0.18);
      float rings = ringAt(uv, vec2(-0.22, 0.1), phase1)
                  + ringAt(uv, vec2(0.34, 0.18), phase2) * 0.8
                  + ringAt(uv, vec2(0.05, -0.34), phase3) * 0.7;
      vec3 col = mix(vec3(0.09, 0.19, 0.24), vec3(0.38, 0.65, 0.72), rings * 0.38);
      a += rings * 0.18 * edge;
      a = clamp(a, 0.0, 0.61);
      gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});

const puddleGroup = new THREE.Group();
world.add(puddleGroup);
function addPuddle(x, z, rx, rz, rot = 0, y = ROAD_Y + 0.022) {
  const shape = new THREE.Shape();
  const segments = 22;
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    const wob = 0.82 + 0.15 * Math.sin(a * 3 + x) + 0.08 * Math.cos(a * 7 + z);
    const px = Math.cos(a) * rx * wob;
    const pz = Math.sin(a) * rz * wob;
    if (i === 0) shape.moveTo(px, pz);
    else shape.lineTo(px, pz);
  }
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 24);
  const mesh = new THREE.Mesh(geo, puddleMaterial);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = rot;
  mesh.position.set(x, y, z);
  mesh.renderOrder = 3;
  puddleGroup.add(mesh);
  return mesh;
}
addPuddle(-0.6, 6.25, 1.45, 0.72, 0.1);
addPuddle(3.65, 7.55, 0.92, 0.48, -0.15);
addPuddle(-4.9, 7.2, 1.05, 0.55, 0.22);
addPuddle(7.1, 1.5, 0.72, 0.48, 0.1);
addPuddle(5.5, -6.5, 0.7, 0.35, -0.3);
addPuddle(1.15, 9.25, 0.64, 0.34, 0.2);
addPuddle(-8.45, 6.2, 0.65, 0.38, -0.1);
// a shallow puddle on the sidewalk by the vending machine
addPuddle(-4.4, 4.18, 0.48, 0.25, 0.2, SIDEWALK_Y + 0.01);

/* -------------------------------------------------------------------------
   Store exterior
   ------------------------------------------------------------------------- */

const store = new THREE.Group();
world.add(store);
const storeCenterX = (STORE.left + STORE.right) / 2;
const storeCenterZ = (STORE.back + STORE.front) / 2;
const storeW = STORE.right - STORE.left;
const storeD = STORE.front - STORE.back;

// solid store volume base
box(storeW, 0.18, storeD, MAT.deepTeal, storeCenterX, 0.09, storeCenterZ, { outline: true, parent: store });
box(storeW - 0.14, 0.03, storeD - 0.14, MAT.cream, storeCenterX, 0.17, storeCenterZ, { parent: store });

// rear and left walls
box(storeW, 3.08, 0.12, MAT.cream, storeCenterX, 1.72, STORE.back + 0.06, { outline: true, parent: store });
box(0.12, 3.08, storeD, MAT.cream, STORE.left + 0.06, 1.72, storeCenterZ, { outline: true, parent: store });

// front lower sill, mullions and top fascia
box(storeW, 0.26, 0.14, MAT.teal, storeCenterX, 0.25, STORE.front - 0.02, { outline: true, parent: store });
box(storeW, 0.52, 0.16, MAT.cream, storeCenterX, 2.99, STORE.front - 0.03, { outline: true, parent: store });
box(storeW - 0.12, 0.055, 0.17, MAT.orange, storeCenterX, 2.78, STORE.front - 0.02, { parent: store });
box(storeW - 0.12, 0.04, 0.17, MAT.tealLight, storeCenterX, 2.72, STORE.front - 0.02, { parent: store });

for (const x of [-4.06, -2.35, -0.62, 1.16, 3.48]) {
  box(0.09, 2.38, 0.14, MAT.teal, x, 1.51, STORE.front - 0.01, { outline: true, parent: store });
}
box(storeW - 0.05, 0.09, 0.14, MAT.teal, storeCenterX, 0.39, STORE.front - 0.01, { parent: store });

// side glass framing
for (const z of [-5.88, -3.7, -1.5, 0.7, 2.6]) {
  box(0.12, 2.4, 0.09, MAT.teal, STORE.right - 0.01, 1.52, z, { outline: true, parent: store });
}
box(0.14, 0.52, storeD, MAT.cream, STORE.right - 0.02, 2.99, storeCenterZ, { outline: true, parent: store });
box(0.16, 0.055, storeD - 0.08, MAT.orange, STORE.right - 0.02, 2.78, storeCenterZ, { parent: store });
box(0.16, 0.24, storeD - 0.1, MAT.teal, STORE.right - 0.02, 0.26, storeCenterZ, { parent: store });

// corner column
box(0.24, 2.65, 0.24, MAT.deepTeal, STORE.right - 0.06, 1.55, STORE.front - 0.02, { outline: true, parent: store });
box(0.3, 0.18, 0.3, MAT.metal, STORE.right - 0.06, 0.28, STORE.front - 0.02, { parent: store });

// roof
box(storeW + 0.3, 0.16, storeD + 0.3, MAT.darkMetal, storeCenterX, STORE.roof, storeCenterZ, { outline: true, parent: store });
box(storeW + 0.18, 0.18, 0.12, MAT.metal, storeCenterX, STORE.roof + 0.15, STORE.front + 0.08, { parent: store });
box(0.12, 0.18, storeD + 0.18, MAT.metal, STORE.right + 0.07, STORE.roof + 0.15, storeCenterZ, { parent: store });
// roof vents and AC
box(1.1, 0.38, 0.72, MAT.metal, 1.55, STORE.roof + 0.3, -3.9, { outline: true, parent: store });
cyl(0.39, 0.39, 0.08, 18, MAT.darkMetal, 1.55, STORE.roof + 0.51, -3.9, { rx: Math.PI / 2, parent: store });
for (let i = 0; i < 3; i++) {
  box(0.06, 0.03, 0.6, MAT.darkMetal, 1.08 + i * 0.45, STORE.roof + 0.52, -3.9, { parent: store });
}
box(0.55, 0.7, 0.55, MAT.concrete, -3.25, STORE.roof + 0.44, -4.8, { outline: true, parent: store });
cyl(0.08, 0.08, 1.0, 10, MAT.metal, -3.25, STORE.roof + 1.2, -4.8, { parent: store });
box(0.9, 0.6, 0.08, MAT.darkMetal, -3.0, STORE.roof + 0.36, -2.2, { outline: true, parent: store });

// glass panes
const glassMaterial = new THREE.MeshBasicMaterial({
  color: 0x8ed8e6,
  transparent: true,
  opacity: 0.075,
  depthWrite: false,
  side: THREE.DoubleSide,
  toneMapped: false,
});
const glassClipped = [];
function addGlass(w, h, x, y, z, ry = 0) {
  const g = plane(w, h, glassMaterial, x, y, z, { ry, renderOrder: 6 });
  glassClipped.push(g);
  const rain = addDecalPlane(rainGlassTexture, w, h, x + (ry === 0 ? 0 : 0.006), y, z + (ry === 0 ? 0.006 : 0), {
    ry,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    renderOrder: 7,
    parent: world,
  });
  rain.material.color = new THREE.Color(0x9edcff);
  return [g, rain];
}

addGlass(5.18, 2.29, -1.48, 1.54, STORE.front + 0.015);
addGlass(7.8, 2.29, 3.69, 1.54, -1.45, Math.PI / 2);
// vertical pane divisions
box(0.065, 2.3, 0.08, MAT.teal, -2.35, 1.54, STORE.front + 0.015, { parent: store });
box(0.065, 2.3, 0.08, MAT.teal, -0.62, 1.54, STORE.front + 0.015, { parent: store });

// door assembly
const doorGroup = new THREE.Group();
store.add(doorGroup);
const doorBaseX = [1.78, 2.73];
const doorPanels = [];
for (let i = 0; i < 2; i++) {
  const g = new THREE.Group();
  const cx = doorBaseX[i];
  const w = 0.96;
  const glassDoor = plane(w, 2.28, glassMaterial, cx, 1.54, STORE.front + 0.045, { renderOrder: 6, parent: g });
  const rainDoor = addDecalPlane(rainGlassTexture, w, 2.28, cx, 1.54, STORE.front + 0.051, {
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    renderOrder: 7,
    parent: g,
  });
  const frame = new THREE.Group();
  frame.position.z = STORE.front + 0.04;
  const top = box(w + 0.06, 0.08, 0.07, MAT.teal, cx, 2.69, 0, { parent: frame });
  const bottom = box(w + 0.06, 0.1, 0.07, MAT.teal, cx, 0.39, 0, { parent: frame });
  const left = box(0.07, 2.3, 0.07, MAT.teal, cx - w / 2, 1.54, 0, { parent: frame });
  const right = box(0.07, 2.3, 0.07, MAT.teal, cx + w / 2, 1.54, 0, { parent: frame });
  for (const m of [top, bottom, left, right]) addOutline(m, 24);
  const handle = box(0.035, 0.72, 0.045, MAT.metal, cx + (i === 0 ? 0.26 : -0.26), 1.42, 0.055, { parent: frame });
  addOutline(handle, 20);
  g.add(frame);
  const labelMat = new THREE.MeshBasicMaterial({ color: 0xe6f4f0, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  plane(0.22, 0.12, labelMat, cx, 1.44, STORE.front + 0.056, { renderOrder: 8, parent: g });
  doorGroup.add(g);
  doorPanels.push({ group: g, baseX: cx, side: i === 0 ? -1 : 1 });
}

// doormat
const matTexture = welcomeMatTexture;
const matMesh = addDecalPlane(matTexture, 1.95, 0.9, 2.25, SIDEWALK_Y + 0.009, 3.32, { rx: -Math.PI / 2, renderOrder: 4 });
box(2.1, 0.08, 0.05, MAT.brass, 2.25, 0.18, 3.8, { parent: store });

// sensor over door
box(0.6, 0.13, 0.16, MAT.darkMetal, 2.25, 2.81, STORE.front + 0.02, { outline: true, parent: store });
const sensorLed = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6a4f, toneMapped: false }));
sensorLed.position.set(2.25, 2.81, STORE.front + 0.11);
store.add(sensorLed);

// shop sign boxes
box(7.5, 0.82, 0.28, MAT.cream, storeCenterX, 3.7, STORE.front + 0.12, { outline: true, parent: store });
const frontSignMat = new THREE.MeshBasicMaterial({ map: frontSignTexture, toneMapped: false });
plane(7.22, 0.67, frontSignMat, storeCenterX, 3.7, STORE.front + 0.266, { renderOrder: 4, parent: store });
box(7.7, 0.05, 0.3, MAT.deepTeal, storeCenterX, 3.27, STORE.front + 0.12, { parent: store });
box(7.7, 0.05, 0.3, MAT.deepTeal, storeCenterX, 4.13, STORE.front + 0.12, { parent: store });

// side horizontal sign
box(0.18, 0.74, 5.5, MAT.cream, STORE.right + 0.18, 3.67, -1.55, { outline: true, parent: store });
const sideSignMat = new THREE.MeshBasicMaterial({ map: sideSignTexture, toneMapped: false });
plane(5.16, 0.55, sideSignMat, STORE.right + 0.277, 3.67, -1.55, { ry: Math.PI / 2, renderOrder: 4, parent: store });

// corner vertical sign
const verticalSignGroup = new THREE.Group();
verticalSignGroup.position.set(4.08, 4.7, 3.05);
store.add(verticalSignGroup);
const vSignBody = box(0.74, 2.48, 0.62, MAT.deepTeal, 0, 0, 0, { outline: true, parent: verticalSignGroup });
const vMatFront = new THREE.MeshBasicMaterial({ map: verticalSignTexture, toneMapped: false });
plane(0.68, 2.35, vMatFront, 0, 0, 0.315, { renderOrder: 4, parent: verticalSignGroup });
const vMatSide = new THREE.MeshBasicMaterial({ map: verticalSideTexture, toneMapped: false });
plane(0.55, 2.35, vMatSide, 0.375, 0, 0, { ry: Math.PI / 2, renderOrder: 4, parent: verticalSignGroup });
box(0.1, 0.1, 0.55, MAT.metal, -0.15, 1.1, -0.1, { parent: verticalSignGroup });
box(0.1, 0.1, 0.55, MAT.metal, -0.15, -1.1, -0.1, { parent: verticalSignGroup });
const verticalGlow = sprite(glowTexture, 0x7ce6c6, 0, 0, 0.38, 2.2, 3.4, 0.1, verticalSignGroup);

// awning
const awning = new THREE.Group();
store.add(awning);
const awningRoof = box(7.55, 0.1, 1.34, MAT.tealLight, storeCenterX, 2.78, 3.53, { outline: true, rx: 0.035, parent: awning });
const awningLip = box(7.55, 0.23, 0.12, MAT.cream, storeCenterX, 2.7, 4.18, { outline: true, parent: awning });
box(7.55, 0.045, 0.13, MAT.orange, storeCenterX, 2.61, 4.19, { parent: awning });
for (const x of [-3.88, 3.25]) {
  tubeBetween(new THREE.Vector3(x, 2.88, 3.02), new THREE.Vector3(x, 2.78, 4.08), 0.028, MAT.metal, 4, awning);
  tubeBetween(new THREE.Vector3(x, 2.88, 3.02), new THREE.Vector3(x, 3.3, 3.36), 0.022, MAT.metal, 4, awning);
}
const awningLightMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
for (const x of [-2.3, 0.35, 2.4]) {
  plane(1.5, 0.05, awningLightMat, x, 2.715, 3.55, { rx: Math.PI / 2, renderOrder: 4, parent: awning });
}
sprite(glowTexture, 0xffc276, 0.2, 2.65, 3.7, 7.0, 2.2, 0.1, awning);

// exterior service details on the left wall
box(0.08, 1.4, 0.5, MAT.darkMetal, STORE.left - 0.04, 2.4, -1.85, { outline: true, parent: store });
cyl(0.03, 0.03, 3.0, 6, MAT.metal, STORE.left - 0.08, 1.6, -4.55, { parent: store });
box(0.4, 0.04, 1.4, MAT.metal, STORE.left - 0.22, 3.2, -3.9, { parent: store });

// sidewalk shop light pool
addLightPool(0.0, 3.6, 7.8, 2.2, 0xffc47a, 0.25);
addLightPool(2.2, 4.4, 2.2, 1.2, 0xffcf8d, 0.15);

/* -------------------------------------------------------------------------
   Store interior
   ------------------------------------------------------------------------- */

const interior = new THREE.Group();
store.add(interior);

// warm floor
box(7.55, 0.09, 8.6, toon(0x786b55), storeCenterX, 0.145, storeCenterZ, { parent: interior });
const floorTexture = canvasTexture(
  512,
  512,
  (ctx, w, h) => {
    ctx.fillStyle = '#d5c9ad';
    ctx.fillRect(0, 0, w, h);
    const n = 8;
    const s = w / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 ? 'rgba(255,250,231,0.16)' : 'rgba(100,85,65,0.08)';
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
    ctx.strokeStyle = 'rgba(85,73,58,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s, 0);
      ctx.lineTo(i * s, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * s);
      ctx.lineTo(w, i * s);
      ctx.stroke();
    }
    drawNoise(ctx, w, h, 900, 0.12);
  },
  { repeat: [3, 3] }
);
const interiorFloorMat = toon(0xffffff, { map: floorTexture, color: 0xd8c9a9, emissive: 0x2b1609, emissiveIntensity: 0.2 });
// The floor plane must stay clear of the base cap below it; coincident surfaces z-fight.
plane(7.54, 8.6, interiorFloorMat, storeCenterX, STORE.floor + 0.008, storeCenterZ, { rx: -Math.PI / 2, parent: interior, renderOrder: 1 });

// nav tape / floor guidance
const navGreen = new THREE.MeshBasicMaterial({ color: 0x3f917b, transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false });
box(0.12, 0.008, 2.1, navGreen, -1.5, STORE.floor + 0.013, -2.85, { parent: interior });
box(0.82, 0.008, 0.11, navGreen, -1.13, STORE.floor + 0.013, -2.85, { parent: interior });
plane(0.6, 0.5, new THREE.MeshBasicMaterial({ color: 0x3f917b, transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false }), 1.8, STORE.floor + 0.014, 1.25, { rx: -Math.PI / 2, parent: interior, renderOrder: 2 });
addDecalPlane(priceStripTexture, 1.8, 0.18, -1.48, STORE.floor + 0.018, 0.02, { rx: -Math.PI / 2, opacity: 0.8, parent: interior, renderOrder: 3 });

// ceiling and light panels
box(7.6, 0.1, 8.65, toon(0xe5dcc7, { emissive: 0x3a200d, emissiveIntensity: 0.2 }), storeCenterX, STORE.ceiling, storeCenterZ, { parent: interior });
const ceilingLightMat = new THREE.MeshBasicMaterial({ color: 0xffe1aa, toneMapped: false });
for (let i = 0; i < 4; i++) {
  for (let j = 0; j < 3; j++) {
    plane(0.82, 0.34, ceilingLightMat, -2.25 + i * 1.5, STORE.ceiling - 0.06, -4.2 + j * 2.5, { rx: Math.PI / 2, parent: interior, renderOrder: 3 });
  }
}
// ceiling beams
for (const z of [-4.5, -2.0, 0.5, 2.35]) {
  box(7.6, 0.09, 0.1, MAT.darkMetal, storeCenterX, STORE.ceiling - 0.12, z, { parent: interior });
}

// wall paint / trim
box(7.55, 2.55, 0.035, toon(0xeadfc7, { emissive: 0x2f1908, emissiveIntensity: 0.22 }), storeCenterX, 1.48, STORE.back + 0.135, { parent: interior });
box(7.55, 0.12, 0.05, MAT.teal, storeCenterX, 0.36, STORE.back + 0.14, { parent: interior });
box(0.035, 2.55, 8.55, toon(0xeadfc7, { emissive: 0x2f1908, emissiveIntensity: 0.22 }), STORE.left + 0.135, 1.48, storeCenterZ, { parent: interior });
box(0.05, 0.12, 8.55, MAT.teal, STORE.left + 0.14, 0.36, storeCenterZ, { parent: interior });

// interior point lights
const interiorLightA = new THREE.PointLight(0xffa45a, 11.0, 12, 1.75);
interiorLightA.position.set(-1.1, 2.55, -1.6);
store.add(interiorLightA);
const interiorLightB = new THREE.PointLight(0xff9a4a, 8.0, 9, 1.7);
interiorLightB.position.set(1.1, 2.3, 1.1);
store.add(interiorLightB);
const coolerLight = new THREE.PointLight(0xcfeaff, 2.8, 5, 2);
coolerLight.position.set(-2.1, 1.75, -4.9);
store.add(coolerLight);

// ------- product instancing -------
const productGeo = new THREE.BoxGeometry(1, 1, 1);
const productMaterial = toon(0xffffff, { emissive: 0x3a1e0b, emissiveIntensity: 0.27 });
const MAX_PRODUCTS = 760;
const products = new THREE.InstancedMesh(productGeo, productMaterial, MAX_PRODUCTS);
products.instanceMatrix.setUsage(THREE.StaticDrawUsage);
products.frustumCulled = false;
let productCount = 0;
const tempObject = new THREE.Object3D();
const tempColor = new THREE.Color();
const productPalette = [
  0xd9e6d8, 0xf1d596, 0xd7634f, 0x589b8d, 0x496e92, 0xeee7d5,
  0xe29b46, 0x7c9b64, 0xb75657, 0x5a739a, 0xf2cf70, 0x94b8ad,
  0xd9899c, 0xeee3cc, 0x6b8c8c, 0xcf7444, 0x486d7b, 0xbacc9b,
];
function addProduct(x, y, z, w, h, d, color, rotY = 0) {
  if (productCount >= MAX_PRODUCTS) return;
  tempObject.position.set(x, y, z);
  tempObject.rotation.set(0, rotY, 0);
  tempObject.scale.set(w, h, d);
  tempObject.updateMatrix();
  products.setMatrixAt(productCount, tempObject.matrix);
  products.setColorAt(productCount, tempColor.setHex(color));
  productCount++;
}
function fillShelfRow(x0, x1, y, z, depth, step, h, paletteOffset = 0) {
  let i = 0;
  for (let x = x0; x <= x1; x += step) {
    const w = step * randRange(0.68, 0.9);
    const d = depth * randRange(0.7, 0.9);
    const color = productPalette[(i + paletteOffset) % productPalette.length];
    addProduct(x, y + h / 2, z + randRange(-0.025, 0.025), w, h * randRange(0.8, 1.12), d, color, randRange(-0.08, 0.08));
    i++;
  }
}

// ------- drink coolers -------
const coolerFrame = toon(0x17383d);
const coolerInner = new THREE.MeshBasicMaterial({ color: 0xddf6f4, toneMapped: false });
const coolerGlass = new THREE.MeshBasicMaterial({ color: 0x9adbe8, transparent: true, opacity: 0.17, depthWrite: false, toneMapped: false });
const bottleMaterial = toon(0xffffff, { emissive: 0x172528, emissiveIntensity: 0.2 });
const bottleGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.25, 7);
const MAX_BOTTLES = 260;
const bottles = new THREE.InstancedMesh(bottleGeo, bottleMaterial, MAX_BOTTLES);
bottles.frustumCulled = false;
let bottleCount = 0;
const bottlePalette = [0xe76a43, 0x4fb49c, 0x92cbe1, 0xe8d7a1, 0xcf6350, 0x6f8fbd, 0xe2b54e, 0x6ab38a];
function addBottle(x, y, z) {
  if (bottleCount >= MAX_BOTTLES) return;
  tempObject.position.set(x, y, z);
  tempObject.rotation.set(0, randRange(0, TAU), 0);
  tempObject.scale.set(1, 1, 1);
  tempObject.updateMatrix();
  bottles.setMatrixAt(bottleCount, tempObject.matrix);
  bottles.setColorAt(bottleCount, tempColor.setHex(bottlePalette[bottleCount % bottlePalette.length]));
  bottleCount++;
}

for (let unit = 0; unit < 3; unit++) {
  const ux = -3.52 + unit * 1.24;
  const uz = STORE.back + 0.42;
  box(1.2, 2.45, 0.68, coolerFrame, ux, 1.44, uz, { outline: true, parent: interior });
  box(1.05, 2.2, 0.04, coolerInner, ux, 1.42, uz + 0.3, { parent: interior });
  plane(1.02, 2.17, coolerGlass, ux, 1.42, uz + 0.36, { parent: interior, renderOrder: 7 });
  for (let shelf = 0; shelf < 4; shelf++) {
    const yy = 0.6 + shelf * 0.5;
    box(1.02, 0.035, 0.43, MAT.metal, ux, yy, uz + 0.12, { parent: interior });
    for (let col = 0; col < 5; col++) {
      addBottle(ux - 0.38 + col * 0.19, yy + 0.16, uz + 0.1 + (col % 2) * 0.06);
      addBottle(ux - 0.38 + col * 0.19, yy + 0.16, uz + 0.28 - (col % 2) * 0.04);
    }
  }
  box(1.15, 0.18, 0.12, MAT.darkMetal, ux, 0.32, uz + 0.33, { parent: interior });
  box(0.6, 0.09, 0.02, MAT.tealLight, ux, 2.55, uz + 0.35, { parent: interior });
}
// cooler header
box(3.75, 0.32, 0.1, MAT.teal, -2.15, 2.82, STORE.back + 0.43, { parent: interior });
addDecalPlane(signTexture(1024, 160, (ctx, w, h) => {
  ctx.fillStyle = '#eaf4e9';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#22685f';
  ctx.font = '900 72px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('COLD DRINKS', w / 2, h / 2 - 4);
  ctx.fillStyle = '#e17b37';
  ctx.font = '700 25px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('つめたい 飲みもの', w / 2, h - 27);
}), 3.6, 0.3, -2.15, 2.88, STORE.back + 0.44, { parent: interior, renderOrder: 8, opacity: 0.95 });

// ------- back-right bento / onigiri shelf -------
box(2.15, 1.78, 0.55, toon(0x395a57), 1.42, 1.04, STORE.back + 0.52, { outline: true, parent: interior });
for (let level = 0; level < 4; level++) {
  const y = 0.48 + level * 0.4;
  box(2.06, 0.035, 0.5, MAT.metal, 1.42, y, STORE.back + 0.52, { parent: interior });
  for (let i = 0; i < 5; i++) {
    const color = level === 0 ? 0xf0d19a : level === 1 ? 0xd67852 : level === 2 ? 0xd7e0c9 : 0x9db8a8;
    addProduct(0.5 + i * 0.42, y + 0.17, STORE.back + 0.52, 0.34, 0.18, 0.32, color, randRange(-0.04, 0.04));
  }
}
addDecalPlane(signTexture(800, 160, (ctx, w, h) => {
  ctx.fillStyle = '#f0ead9';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d47735';
  ctx.font = '900 66px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BENTO & ONIGIRI', w / 2, 65);
  ctx.fillStyle = '#3b675e';
  ctx.font = '700 26px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('できたて お弁当', w / 2, 124);
}), 1.9, 0.33, 1.42, 2.08, STORE.back + 0.84, { parent: interior, renderOrder: 8 });

// ------- left wall snacks / instant food -------
for (let unit = 0; unit < 2; unit++) {
  const z = -3.75 + unit * 1.9;
  box(0.62, 2.05, 1.68, toon(0x304d4d), STORE.left + 0.48, 1.13, z, { outline: true, parent: interior });
  for (let level = 0; level < 4; level++) {
    const y = 0.36 + level * 0.42;
    box(0.57, 0.03, 1.6, MAT.metal, STORE.left + 0.5, y, z, { parent: interior });
    for (let i = 0; i < 4; i++) {
      addProduct(STORE.left + 0.46, y + 0.15, z - 0.62 + i * 0.4, 0.35, 0.24, 0.3, productPalette[(unit * 4 + level + i) % productPalette.length], 0.04);
    }
  }
  addDecalPlane(priceStripTexture, 1.55, 0.15, STORE.left + 0.77, 1.86, z, { ry: Math.PI / 2, parent: interior, renderOrder: 8, opacity: 0.8 });
}

// ------- center island gondola -------
const island = new THREE.Group();
island.position.set(-0.72, 0, -1.82);
interior.add(island);
box(1.18, 0.13, 2.6, MAT.darkMetal, 0, 0.26, 0, { outline: true, parent: island });
box(1.12, 0.9, 2.52, toon(0xe7dfca), 0, 0.77, 0, { parent: island });
for (let side = -1; side <= 1; side += 2) {
  for (let level = 0; level < 3; level++) {
    const y = 0.58 + level * 0.37;
    box(0.56, 0.03, 2.46, MAT.metal, side * 0.32, y, 0, { parent: island });
    for (let i = 0; i < 7; i++) {
      addProduct(
        side * 0.32 + randRange(-0.12, 0.12),
        y + 0.15,
        -1.05 + i * 0.34,
        0.33,
        randRange(0.16, 0.28),
        0.28,
        productPalette[(level * 3 + i + (side > 0 ? 2 : 0)) % productPalette.length],
        0
      );
    }
  }
}
// top display row
for (let i = 0; i < 5; i++) {
  addProduct(-0.06, 1.29, -0.9 + i * 0.45, 0.34, 0.23, 0.3, productPalette[(i * 3 + 2) % productPalette.length]);
}
addDecalPlane(signTexture(600, 160, (ctx, w, h) => {
  ctx.fillStyle = '#f1ead9';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2b726b';
  ctx.font = '900 57px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SNACKS', w / 2, 64);
  ctx.fillStyle = '#d47734';
  ctx.font = '700 27px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('おやつ いろいろ', w / 2, 123);
}), 1.16, 0.31, 0, 1.36, 0, { y: 0, parent: island, renderOrder: 8, rx: 0, ry: 0 });

// ------- checkout counter -------
const counter = new THREE.Group();
counter.position.set(1.95, 0, -0.1);
interior.add(counter);
box(2.1, 0.9, 0.66, toon(0xd5cbb6), 0, 0.58, 0, { outline: true, parent: counter });
box(2.16, 0.07, 0.78, toon(0xece3cd), 0, 1.06, 0, { outline: true, parent: counter });
box(2.1, 0.18, 0.03, MAT.teal, 0, 0.46, 0.34, { parent: counter });
box(0.05, 0.35, 0.72, MAT.teal, 0.62, 0.72, 0.32, { parent: counter });
// register
box(0.54, 0.35, 0.35, MAT.darkMetal, 0.45, 1.26, -0.02, { outline: true, rx: -0.08, parent: counter });
plane(0.3, 0.18, new THREE.MeshBasicMaterial({ color: 0x9ce6d2, toneMapped: false }), 0.45, 1.28, 0.165, { rx: -0.08, parent: counter, renderOrder: 5 });
box(0.32, 0.06, 0.26, MAT.metal, 0.45, 1.11, 0.15, { parent: counter });
// card reader
box(0.15, 0.09, 0.14, MAT.darkMetal, 0.84, 1.15, 0.2, { parent: counter });
plane(0.1, 0.06, new THREE.MeshBasicMaterial({ color: 0x6bccb3, toneMapped: false }), 0.84, 1.2, 0.274, { rx: -0.2, parent: counter, renderOrder: 5 });
// receipt printer
box(0.22, 0.18, 0.24, MAT.metal, 0.05, 1.2, 0.03, { parent: counter });
// little basket
box(0.34, 0.14, 0.24, MAT.tealLight, 0.95, 1.17, -0.23, { parent: counter });

// ------- coffee machine on rear counter -------
const coffeeStation = new THREE.Group();
coffeeStation.position.set(2.72, 0, -1.45);
interior.add(coffeeStation);
box(1.25, 0.88, 0.66, toon(0xcfc5b0), 0, 0.58, 0, { outline: true, parent: coffeeStation });
box(1.28, 0.06, 0.72, MAT.cream, 0, 1.02, 0.02, { parent: coffeeStation });
box(0.62, 0.82, 0.48, MAT.darkMetal, 0.05, 1.5, -0.04, { outline: true, parent: coffeeStation });
plane(0.36, 0.25, new THREE.MeshBasicMaterial({ color: 0xf6c476, toneMapped: false }), 0.05, 1.61, 0.205, { parent: coffeeStation, renderOrder: 5 });
plane(0.2, 0.09, new THREE.MeshBasicMaterial({ color: 0x62d8c2, toneMapped: false }), 0.05, 1.43, 0.21, { parent: coffeeStation, renderOrder: 5 });
box(0.16, 0.14, 0.15, MAT.metal, 0.05, 1.18, 0.12, { parent: coffeeStation });
for (let i = 0; i < 3; i++) {
  cyl(0.04, 0.045, 0.09, 8, MAT.paper, 0.26 + i * 0.13, 1.08, 0.2, { parent: coffeeStation });
}
addDecalPlane(signTexture(512, 128, (ctx, w, h) => {
  ctx.fillStyle = '#f1e4cb';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#6c3e2d';
  ctx.font = '900 48px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRESH COFFEE', w / 2, 54);
  ctx.fillStyle = '#c47a42';
  ctx.font = '600 23px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('いれたて', w / 2, 99);
}), 0.95, 0.2, -0.17, 1.82, 0.25, { parent: coffeeStation, renderOrder: 6 });

// ------- hot food case (oden) -------
const hotCase = new THREE.Group();
hotCase.position.set(0.65, 0, -0.98);
interior.add(hotCase);
box(1.0, 0.56, 0.62, MAT.metal, 0, 0.44, 0, { outline: true, parent: hotCase });
box(0.94, 0.27, 0.56, toon(0x8b5b34), 0, 0.28, 0, { parent: hotCase });
const hotGlassMat = new THREE.MeshBasicMaterial({ color: 0xffb85e, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false });
plane(0.93, 0.55, hotGlassMat, 0, 0.79, 0.315, { parent: hotCase, renderOrder: 6 });
plane(0.93, 0.55, hotGlassMat, 0, 0.79, -0.315, { parent: hotCase, renderOrder: 6, ry: Math.PI });
plane(0.6, 0.55, hotGlassMat, 0.465, 0.79, 0, { parent: hotCase, renderOrder: 6, ry: Math.PI / 2 });
const hotLight = new THREE.PointLight(0xff8a3c, 1.7, 1.7, 2);
hotLight.position.set(0.65, 1.03, -0.95);
interior.add(hotLight);
for (let i = 0; i < 7; i++) {
  const x = -0.35 + (i % 4) * 0.22;
  const z = -0.12 + Math.floor(i / 4) * 0.2;
  cyl(0.028, 0.028, 0.48, 6, MAT.wood, x, 0.58, z, { parent: hotCase });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 5), toon(i % 2 ? 0xd6a35f : 0xe9c477));
  ball.position.set(x, 0.78, z);
  hotCase.add(ball);
}
addDecalPlane(signTexture(512, 118, (ctx, w, h) => {
  ctx.fillStyle = '#7f3e2c';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffe3ad';
  ctx.font = '900 52px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOT SNACK', w / 2, 57);
  ctx.fillStyle = '#f2aa67';
  ctx.font = '600 22px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('おでん・からあげ', w / 2, 96);
}), 0.95, 0.22, 0, 0.92, 0.316, { parent: hotCase, renderOrder: 7 });

// ------- ice cream chest freezer -------
const iceChest = new THREE.Group();
iceChest.position.set(-2.35, 0, 2.02);
interior.add(iceChest);
box(1.5, 0.82, 0.78, toon(0xe4e1d4), 0, 0.54, 0, { outline: true, parent: iceChest });
box(1.56, 0.09, 0.84, toon(0x5396a0), 0, 0.99, 0, { parent: iceChest });
plane(1.25, 0.18, new THREE.MeshBasicMaterial({ color: 0x9be6e3, toneMapped: false }), 0, 0.74, 0.401, { parent: iceChest, renderOrder: 5 });
box(1.44, 0.14, 0.72, toon(0x3f7b85), 0, 0.32, 0, { parent: iceChest });
addDecalPlane(signTexture(640, 140, (ctx, w, h) => {
  ctx.fillStyle = '#d7eef1';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#286c7e';
  ctx.font = '900 64px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ICE CREAM', w / 2, 56);
  ctx.fillStyle = '#db7e3d';
  ctx.font = '600 25px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('つめたい！', w / 2, 111);
}), 1.22, 0.27, 0, 1.11, 0.405, { parent: iceChest, renderOrder: 6 });

// ------- magazine rack along the left wall -------
const magGroup = new THREE.Group();
magGroup.position.set(STORE.left + 0.42, 0, 0.9);
interior.add(magGroup);
box(0.45, 1.1, 2.1, toon(0x384f4c), 0, 0.7, 0, { outline: true, parent: magGroup });
for (let side = 0; side < 2; side++) {
  for (let level = 0; level < 3; level++) {
    const y = 0.39 + level * 0.3;
    const x = -0.17;
    for (let i = 0; i < 5; i++) {
      const tex = magazineTextures[(side * 5 + level * 2 + i) % magazineTextures.length];
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      plane(0.22, 0.29, mat, x + side * 0.27, y, -0.78 + i * 0.39, { ry: Math.PI / 2, parent: magGroup, renderOrder: 6 });
    }
    box(0.04, 0.03, 1.95, MAT.metal, x + side * 0.26, y - 0.17, 0, { parent: magGroup });
  }
}

// ------- staff / storage door -------
const staffDoor = new THREE.Group();
staffDoor.position.set(2.9, 0, STORE.back + 0.16);
interior.add(staffDoor);
box(0.92, 2.08, 0.08, toon(0x5c6c68), 0, 1.2, 0, { outline: true, parent: staffDoor });
box(0.64, 0.5, 0.03, toon(0xb7c9c2), 0, 1.75, 0.055, { parent: staffDoor });
plane(0.44, 0.1, new THREE.MeshBasicMaterial({ color: 0xe8e2cc, toneMapped: false }), 0, 1.41, 0.06, { parent: staffDoor, renderOrder: 5 });
addDecalPlane(signTexture(512, 120, (ctx, w, h) => {
  ctx.fillStyle = '#eae2ce';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#875b3f';
  ctx.font = '700 44px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAFF ONLY', w / 2, 48);
  ctx.fillStyle = '#5e5b50';
  ctx.font = '500 22px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('関係者以外立入禁止', w / 2, 91);
}), 0.72, 0.17, 0, 2.03, 0.065, { parent: staffDoor, renderOrder: 5 });
// stock boxes beside the door
for (let i = 0; i < 3; i++) {
  box(0.42, 0.26, 0.34, toon(0x9b7b55), 2.18 + (i % 2) * 0.24, 0.36 + i * 0.26, STORE.back + 0.46 + (i % 2) * 0.1, { outline: true, parent: interior });
}

// ------- interior posters / lightboxes -------
const posterCoffeeMesh = plane(0.82, 1.15, new THREE.MeshBasicMaterial({ map: posterCoffee, toneMapped: false }), -3.75, 1.72, -5.68, { renderOrder: 4, parent: interior });
const posterIceMesh = plane(0.82, 1.15, new THREE.MeshBasicMaterial({ map: posterIce, toneMapped: false }), 3.42, 1.78, 1.7, { ry: -Math.PI / 2, renderOrder: 4, parent: interior });
const posterNewMesh = plane(0.74, 1.04, new THREE.MeshBasicMaterial({ map: posterNew, toneMapped: false }), STORE.left + 0.145, 1.65, 2.55, { ry: Math.PI / 2, renderOrder: 4, parent: interior });

// wall clock
const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), new THREE.MeshBasicMaterial({ color: 0xf2ead8, toneMapped: false }));
clockFace.position.set(1.0, 2.4, STORE.back + 0.17);
interior.add(clockFace);
const clockHand = box(0.015, 0.13, 0.01, MAT.ink, 1.0, 2.46, STORE.back + 0.19, { parent: interior });

// hanging aisle signs
function hangingSign(x, z, y, tex, w = 1.1, h = 0.35) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  interior.add(g);
  box(w + 0.08, h + 0.08, 0.035, MAT.teal, 0, 0, 0, { outline: true, parent: g });
  plane(w, h, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0.022, { parent: g, renderOrder: 5 });
  tubeBetween(new THREE.Vector3(-w * 0.35, h / 2 + 0.02, 0), new THREE.Vector3(-w * 0.35, 0.25, 0), 0.006, MAT.metal, 3, g);
  tubeBetween(new THREE.Vector3(w * 0.35, h / 2 + 0.02, 0), new THREE.Vector3(w * 0.35, 0.25, 0), 0.006, MAT.metal, 3, g);
}
hangingSign(-1.4, -0.95, 2.27, signTexture(640, 220, (ctx, w, h) => {
  ctx.fillStyle = '#e7efe7';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2d7768';
  ctx.font = '900 56px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DRINKS', w / 2, 76);
  ctx.fillStyle = '#c97438';
  ctx.font = '700 25px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('のみもの', w / 2, 148);
}), 1.0, 0.33);
hangingSign(0.0, 1.45, 2.25, signTexture(640, 220, (ctx, w, h) => {
  ctx.fillStyle = '#f1e8d3';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2f6e67';
  ctx.font = '900 52px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOT FOOD', w / 2, 76);
  ctx.fillStyle = '#d07d3b';
  ctx.font = '700 25px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('ホットスナック', w / 2, 148);
}), 1.0, 0.33);

// interior security camera
const camBody = box(0.18, 0.1, 0.14, MAT.paper, -2.85, 2.55, 0.1, { outline: true, ry: 0.4, parent: interior });
const camLens = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), new THREE.MeshBasicMaterial({ color: 0x081013, toneMapped: false }));
camLens.position.set(-2.76, 2.53, 0.18);
interior.add(camLens);

// ------- small ATM / payment corner -------
box(0.6, 1.15, 0.44, toon(0xc4c7b9), 3.1, 0.85, 1.35, { outline: true, ry: -Math.PI / 2, parent: interior });
plane(0.34, 0.23, new THREE.MeshBasicMaterial({ color: 0x8cd9c7, toneMapped: false }), 3.1, 1.16, 1.585, { ry: Math.PI, parent: interior, renderOrder: 5 });
addDecalPlane(signTexture(360, 120, (ctx, w, h) => {
  ctx.fillStyle = '#2e6f68';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f0e8d4';
  ctx.font = '900 54px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ATM', w / 2, 62);
}), 0.55, 0.18, 3.1, 1.55, 1.82, { ry: Math.PI, parent: interior, renderOrder: 6 });

// finalize instanced meshes
products.count = productCount;
products.instanceMatrix.needsUpdate = true;
if (products.instanceColor) products.instanceColor.needsUpdate = true;
interior.add(products);
bottles.count = bottleCount;
bottles.instanceMatrix.needsUpdate = true;
if (bottles.instanceColor) bottles.instanceColor.needsUpdate = true;
interior.add(bottles);

/* -------------------------------------------------------------------------
   Left block: coffee shop, alley, apartment
   ------------------------------------------------------------------------- */

const leftShop = new THREE.Group();
world.add(leftShop);
const leftShopBody = box(3.7, 4.15, 3.65, toon(0x3b4c4b), -8.08, 2.08, 2.02, { outline: true, parent: leftShop });
box(3.78, 0.22, 3.73, MAT.darkMetal, -8.08, 4.22, 2.02, { outline: true, parent: leftShop });
// ground floor shutter
box(2.0, 1.7, 0.08, toon(0x5d6963), -8.4, 1.04, 3.86, { outline: true, parent: leftShop });
const shutterTexture = canvasTexture(512, 256, (ctx, w, h) => {
  ctx.fillStyle = '#69736d';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(36,46,44,0.55)';
  ctx.lineWidth = 5;
  for (let y = 10; y < h; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(230,226,206,0.2)';
  ctx.fillRect(0, 12, w, 4);
});
addDecalPlane(shutterTexture, 1.9, 1.6, -8.4, 1.04, 3.907, { opacity: 0.75, parent: leftShop, renderOrder: 3 });
// small warm shop window / door
box(1.1, 1.85, 0.06, toon(0x1b292d), -6.95, 1.13, 3.89, { outline: true, parent: leftShop });
plane(0.84, 1.6, new THREE.MeshBasicMaterial({ color: 0xf3bb72, toneMapped: false }), -6.95, 1.13, 3.93, { parent: leftShop, renderOrder: 4 });
box(0.06, 1.7, 0.07, MAT.wood, -6.95, 1.13, 3.96, { parent: leftShop });
// curtain
plane(0.8, 0.3, new THREE.MeshBasicMaterial({ color: 0xc76a4e, transparent: true, opacity: 0.75, toneMapped: false }), -6.95, 1.8, 3.95, { parent: leftShop, renderOrder: 5 });
// upper floor windows
box(3.66, 0.1, 0.12, MAT.wood, -8.08, 2.7, 3.87, { parent: leftShop });
for (let i = 0; i < 2; i++) {
  box(1.2, 0.95, 0.05, toon(0x15252b), -8.85 + i * 1.6, 3.45, 3.89, { outline: true, parent: leftShop });
  plane(1.0, 0.76, new THREE.MeshBasicMaterial({ color: i === 0 ? 0x4b7382 : 0xf1c27d, toneMapped: false }), -8.85 + i * 1.6, 3.45, 3.93, { parent: leftShop, renderOrder: 4 });
  box(1.1, 0.06, 0.09, MAT.metal, -8.85 + i * 1.6, 2.95, 3.96, { parent: leftShop });
}
// little awning & sign
box(2.45, 0.08, 0.5, MAT.teal, -7.55, 2.74, 4.06, { outline: true, parent: leftShop });
const coffeeSign = signTexture(800, 200, (ctx, w, h) => {
  ctx.fillStyle = '#253f3f';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d9bd83';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = '#ecd9ac';
  ctx.font = '700 54px "Hiragino Sans", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('喫茶  ゆめ', w / 2, 78);
  ctx.fillStyle = '#b58f58';
  ctx.font = '400 26px "Arial", sans-serif';
  ctx.fillText('COFFEE  /  YUME', w / 2, 136);
});
addDecalPlane(coffeeSign, 1.6, 0.4, -7.55, 3.0, 4.15, { parent: leftShop, renderOrder: 5 });
// old lantern
cyl(0.09, 0.11, 0.4, 8, toon(0x5d3c2b), -6.5, 2.45, 4.02, { parent: leftShop });
sprite(glowTexture, 0xffb15d, -6.5, 2.42, 4.12, 1.2, 1.2, 0.18);
addContactShadow(-8.05, 2.1, 4.4, 4.0, 0.4, 0.007);

// alley between coffee shop and store
const alleyFloorMat = toon(0x5e6660);
box(1.65, 0.12, 6.2, alleyFloorMat, -5.16, 0.06, 1.0, { parent: world });
const alleyPuddle = addPuddle(-5.1, 2.4, 0.44, 0.25, 0.1, 0.125);
// alley walls / pipes
box(0.12, 2.8, 5.8, toon(0x59645f), -6.03, 1.45, 1.05, { parent: world });
box(0.08, 2.2, 0.8, toon(0x2d3d3e), STORE.left - 0.02, 1.5, -1.9, { parent: world });
cyl(0.035, 0.035, 5.5, 6, MAT.darkMetal, -5.94, 1.3, 0.2, { rx: Math.PI / 2, parent: world });
// warm lantern deep in alley
box(0.22, 0.3, 0.2, MAT.darkMetal, -5.88, 2.65, -1.9, { outline: true, parent: world });
const alleyLamp = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.1), new THREE.MeshBasicMaterial({ color: 0xffbd6e, toneMapped: false }));
alleyLamp.position.set(-5.79, 2.65, -1.9);
world.add(alleyLamp);
sprite(glowTexture, 0xffb15e, -5.7, 2.65, -1.88, 1.45, 1.45, 0.18);
const alleyLight = new THREE.PointLight(0xffb466, 4.0, 5, 2);
alleyLight.position.set(-5.55, 2.5, -1.7);
world.add(alleyLight);
// crates and stacked boxes
for (let i = 0; i < 2; i++) {
  box(0.5, 0.35, 0.42, toon(i ? 0x9e5537 : 0x527c63), -5.55, 0.33 + i * 0.32, 0.65, { outline: true, parent: world });
}
box(0.42, 0.3, 0.36, toon(0x9f7c55), -5.6, 0.27, -0.5, { outline: true, parent: world });
// noren at the alley mouth
box(0.06, 0.9, 0.05, MAT.wood, -4.38, 2.35, 3.82, { parent: world });
const norenMat = new THREE.MeshBasicMaterial({ color: 0x315f58, transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false });
for (let i = 0; i < 3; i++) {
  plane(0.4, 0.62, norenMat, -5.34 + i * 0.43, 1.98, 3.8, { parent: world, renderOrder: 4 });
}

// AC unit on alley wall
box(0.62, 0.45, 0.3, toon(0xb9b7a8), -5.8, 2.34, 1.9, { outline: true, parent: world });
const fanMat = new THREE.MeshBasicMaterial({ color: 0x4d5e5f, toneMapped: false });
const fan = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), fanMat);
fan.position.set(-5.48, 2.34, 1.9);
fan.rotation.y = -Math.PI / 2;
world.add(fan);
for (let i = 0; i < 3; i++) {
  const blade = box(0.02, 0.11, 0.035, MAT.darkMetal, -5.47, 2.34, 1.9, { parent: world });
  blade.rotation.x = i * TAU / 3;
}

// bulletin board on coffee shop
const bulletin = new THREE.Group();
bulletin.position.set(-7.9, 1.45, 3.94);
world.add(bulletin);
box(1.5, 1.0, 0.07, MAT.wood, 0, 0, 0, { outline: true, parent: bulletin });
plane(1.34, 0.85, new THREE.MeshBasicMaterial({ map: boardTexture, toneMapped: false }), 0, 0, 0.045, { parent: bulletin, renderOrder: 4 });
box(1.65, 0.06, 0.24, MAT.wood, 0, 0.56, 0.02, { parent: bulletin });


// rear service annex filling the courtyard between the coffee shop and apartment
const rearAnnex = new THREE.Group();
world.add(rearAnnex);
box(3.8, 2.65, 3.4, toon(0x344541), -8.0, 1.325, -1.52, { outline: true, parent: rearAnnex });
box(3.95, 0.16, 3.55, MAT.darkMetal, -8.0, 2.72, -1.52, { outline: true, parent: rearAnnex });
// small warm side window facing the alley
box(0.08, 0.72, 1.1, toon(0x111c21), -6.08, 1.55, -1.55, { outline: true, parent: rearAnnex });
plane(0.9, 0.55, new THREE.MeshBasicMaterial({ color: 0xe6b167, toneMapped: false }), -6.03, 1.55, -1.55, { ry: Math.PI / 2, parent: rearAnnex, renderOrder: 4 });
box(0.06, 0.03, 0.9, MAT.metal, -6.0, 1.55, -1.55, { parent: rearAnnex });
// roof vents and a wall-mounted AC
box(0.65, 0.28, 0.5, MAT.metal, -8.45, 2.96, -1.7, { outline: true, parent: rearAnnex });
cyl(0.2, 0.2, 0.06, 12, MAT.darkMetal, -8.45, 3.11, -1.7, { rx: Math.PI / 2, parent: rearAnnex });
box(0.55, 0.38, 0.3, toon(0xb4b4a6), -7.3, 2.0, 0.2, { outline: true, ry: Math.PI / 2, parent: rearAnnex });
box(0.8, 0.55, 0.55, toon(0x6b6a5d), -9.0, 2.95, -2.4, { outline: true, parent: rearAnnex });
addContactShadow(-8.0, -1.5, 4.2, 3.9, 0.34, 0.008);

// apartment behind left shop
const leftApartment = new THREE.Group();
world.add(leftApartment);
box(4.0, 6.35, 6.5, toon(0x2a3842), -7.9, 3.17, -6.55, { outline: true, parent: leftApartment });
box(4.15, 0.22, 6.7, MAT.darkMetal, -7.9, 6.45, -6.55, { outline: true, parent: leftApartment });
// front facade windows (facing +z)
for (let floor = 0; floor < 2; floor++) {
  for (let col = 0; col < 2; col++) {
    const x = -9.05 + col * 2.3;
    const y = 4.1 + floor * 1.8;
    box(1.18, 1.03, 0.06, toon(0x101a22), x, y, -3.28, { outline: true, parent: leftApartment });
    const lit = (floor + col) % 2 === 0;
    plane(1.02, 0.86, new THREE.MeshBasicMaterial({ color: lit ? 0xe8b66f : 0x365769, toneMapped: false }), x, y, -3.24, { parent: leftApartment, renderOrder: 4 });
    box(0.56, 0.03, 0.05, MAT.metal, x, y, -3.19, { parent: leftApartment });
  }
}
// balconies
for (let floor = 0; floor < 2; floor++) {
  const y = 3.45 + floor * 1.8;
  box(4.0, 0.12, 0.5, MAT.darkMetal, -7.9, y, -3.0, { outline: true, parent: leftApartment });
  for (let i = 0; i < 8; i++) {
    box(0.035, 0.85, 0.035, MAT.metal, -9.75 + i * 0.52, y + 0.45, -2.8, { parent: leftApartment });
  }
  box(4.0, 0.045, 0.04, MAT.metal, -7.9, y + 0.86, -2.8, { parent: leftApartment });
}
// side windows facing store
for (let floor = 0; floor < 2; floor++) {
  for (let i = 0; i < 2; i++) {
    const z = -8.2 + i * 2.0;
    const y = 4.35 + floor * 1.8;
    box(0.06, 0.88, 1.05, toon(0x101a22), -5.87, y, z, { outline: true, parent: leftApartment });
    plane(0.82, 0.72, new THREE.MeshBasicMaterial({ color: (i + floor) % 2 ? 0xdfad6b : 0x365768, toneMapped: false }), -5.82, y, z, { ry: Math.PI / 2, parent: leftApartment, renderOrder: 4 });
  }
}
// pipes and rooftop antenna
cyl(0.045, 0.045, 5.9, 7, MAT.darkMetal, -5.9, 3.1, -2.98, { parent: leftApartment });
box(0.06, 2.0, 0.06, MAT.darkMetal, -9.65, 7.0, -7.0, { parent: leftApartment });
box(0.8, 0.04, 0.04, MAT.darkMetal, -9.3, 7.8, -7.0, { parent: leftApartment });
cyl(0.45, 0.45, 0.8, 10, MAT.concrete, -8.8, 7.0, -8.2, { parent: leftApartment });

// apartment AC units
for (const [x, y, z, ry] of [[-5.95, 2.2, -5.9, -Math.PI / 2], [-5.95, 4.0, -5.9, -Math.PI / 2]]) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  leftApartment.add(g);
  box(0.58, 0.4, 0.3, toon(0xb8b7aa), 0, 0, 0, { outline: true, parent: g });
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.12, 14), new THREE.MeshBasicMaterial({ color: 0x4b5b5b, toneMapped: false }));
  fan.position.set(0, 0, 0.16);
  g.add(fan);
}

// background apartment behind the store
const backApartment = new THREE.Group();
world.add(backApartment);
box(8.0, 7.1, 3.5, toon(0x25333e), 0.05, 3.55, -8.1, { outline: true, parent: backApartment });
box(8.25, 0.25, 3.75, MAT.darkMetal, 0.05, 7.15, -8.1, { outline: true, parent: backApartment });
for (let floor = 0; floor < 4; floor++) {
  for (let col = 0; col < 4; col++) {
    const x = -2.85 + col * 1.9;
    const y = 4.05 + (floor % 3) * 1.45;
    if (y > 6.9) continue;
    box(1.08, 0.92, 0.07, toon(0x0f1921), x, y, -6.32, { outline: true, parent: backApartment });
    const lit = (floor * 4 + col) % 5 === 0 || (floor + col) % 7 === 3;
    plane(0.92, 0.77, new THREE.MeshBasicMaterial({ color: lit ? 0xf0bd76 : 0x365468, toneMapped: false }), x, y, -6.28, { parent: backApartment, renderOrder: 4 });
    box(0.46, 0.025, 0.04, MAT.metal, x, y, -6.24, { parent: backApartment });
  }
}
for (let floor = 0; floor < 2; floor++) {
  const y = 3.3 + floor * 1.85;
  box(8.0, 0.1, 0.46, MAT.darkMetal, 0.05, y, -6.15, { outline: true, parent: backApartment });
  for (let i = 0; i < 13; i++) {
    box(0.035, 0.7, 0.035, MAT.metal, -3.8 + i * 0.62, y + 0.37, -5.98, { parent: backApartment });
  }
  box(8.0, 0.04, 0.035, MAT.metal, 0.05, y + 0.72, -5.98, { parent: backApartment });
}
// water tank + aerial
cyl(0.62, 0.62, 1.0, 12, MAT.concrete, 0.8, 7.75, -8.4, { parent: backApartment });
cyl(0.72, 0.72, 0.08, 12, MAT.darkMetal, 0.8, 8.28, -8.4, { parent: backApartment });
box(0.06, 2.1, 0.06, MAT.darkMetal, 2.9, 8.0, -8.8, { parent: backApartment });
box(0.65, 0.03, 0.03, MAT.darkMetal, 3.2, 8.95, -8.8, { parent: backApartment });

/* -------------------------------------------------------------------------
   Right-side buildings, traffic light and parking
   ------------------------------------------------------------------------- */

// A narrow row across the side street; the diorama cuts through the facades.
const rightBlock = new THREE.Group();
world.add(rightBlock);
box(1.35, 5.2, 4.9, toon(0x293943), 9.65, 2.6, -7.1, { outline: true, parent: rightBlock });
box(1.45, 0.2, 5.0, MAT.darkMetal, 9.65, 5.22, -7.1, { outline: true, parent: rightBlock });
// windows facing the street (toward -x)
for (let floor = 0; floor < 3; floor++) {
  for (let i = 0; i < 2; i++) {
    const z = -8.7 + i * 1.9;
    const y = 2.5 + floor * 1.5;
    box(0.06, 0.72, 0.96, toon(0x101820), 8.95, y, z, { outline: true, parent: rightBlock });
    const lit = (floor + i) % 4 === 0;
    plane(0.75, 0.58, new THREE.MeshBasicMaterial({ color: lit ? 0xddb071 : 0x345567, toneMapped: false }), 8.91, y, z, { ry: -Math.PI / 2, parent: rightBlock, renderOrder: 4 });
  }
}
// vertical sign on the far building
box(1.35, 0.12, 0.12, MAT.darkMetal, 9.3, 5.45, -5.8, { parent: rightBlock });
const farShopSign = signTexture(320, 900, (ctx, w, h) => {
  ctx.fillStyle = '#355e62';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d1aa68';
  ctx.lineWidth = 5;
  ctx.strokeRect(9, 9, w - 18, h - 18);
  ctx.fillStyle = '#e8d5a7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 52px "Hiragino Sans", "Arial", sans-serif';
  ctx.fillText('古', w / 2, 210);
  ctx.fillText('書', w / 2, 320);
  ctx.fillText('房', w / 2, 430);
  ctx.fillStyle = '#bfa46d';
  ctx.font = '500 25px "Arial", sans-serif';
  ctx.fillText('BOOKS', w / 2, 620);
  ctx.fillStyle = '#df8841';
  ctx.fillRect(30, 730, w - 60, 8);
});
addDecalPlane(farShopSign, 0.55, 1.7, 8.87, 4.0, -5.8, { ry: -Math.PI / 2, parent: rightBlock, renderOrder: 5, opacity: 0.85 });

// nearer right side low building
box(1.25, 4.4, 5.4, toon(0x38454a), 9.72, 2.2, -1.65, { outline: true, parent: rightBlock });
box(1.35, 0.18, 5.5, MAT.darkMetal, 9.72, 4.44, -1.65, { outline: true, parent: rightBlock });
for (let floor = 0; floor < 2; floor++) {
  for (let i = 0; i < 2; i++) {
    const z = -3.2 + i * 2.1;
    const y = 2.45 + floor * 1.5;
    box(0.06, 0.82, 1.1, toon(0x0f1920), 9.08, y, z, { outline: true, parent: rightBlock });
    plane(0.9, 0.68, new THREE.MeshBasicMaterial({ color: (i + floor) % 3 === 0 ? 0xd4aa71 : 0x335263, toneMapped: false }), 9.04, y, z, { ry: -Math.PI / 2, parent: rightBlock, renderOrder: 4 });
    box(0.5, 0.025, 0.03, MAT.metal, 9.0, y, z, { parent: rightBlock });
  }
}
// balcony rails
for (let floor = 0; floor < 2; floor++) {
  const y = 1.85 + floor * 1.5;
  box(0.38, 0.09, 5.2, MAT.darkMetal, 8.94, y, -1.65, { outline: true, parent: rightBlock });
  for (let i = 0; i < 10; i++) {
    box(0.03, 0.6, 0.03, MAT.metal, 8.78, y + 0.33, -3.95 + i * 0.52, { parent: rightBlock });
  }
  box(0.03, 0.035, 5.15, MAT.metal, 8.78, y + 0.63, -1.65, { parent: rightBlock });
}
// lit vending machine under the right building
const rightVending = new THREE.Group();
rightVending.position.set(9.18, 0.14, 2.25);
rightVending.rotation.y = -Math.PI / 2;
rightBlock.add(rightVending);
box(0.9, 1.8, 0.7, toon(0xd8d3c4), 0, 0.9, 0, { outline: true, parent: rightVending });
box(0.98, 0.2, 0.76, MAT.red, 0, 1.78, 0, { parent: rightVending });
plane(0.78, 1.48, new THREE.MeshBasicMaterial({ map: vendingTexture, toneMapped: false }), 0, 1.0, 0.356, { parent: rightVending, renderOrder: 5 });
addLightPool(9.1, 2.25, 2.2, 1.4, 0xffb168, 0.12, SIDEWALK_Y + 0.008);
sprite(glowTexture, 0xffb36d, 9.1, 1.2, 2.9, 2.4, 2.0, 0.12);

// left front vending machine (main one)
const vendingGroup = new THREE.Group();
vendingGroup.position.set(-4.78, 0, 3.34);
world.add(vendingGroup);
box(1.0, 1.9, 0.72, toon(0xd9d3c2), 0, 0.98, 0, { outline: true, parent: vendingGroup });
box(1.08, 0.2, 0.8, MAT.red, 0, 1.88, 0, { outline: true, parent: vendingGroup });
box(1.04, 0.1, 0.76, MAT.darkMetal, 0, 0.11, 0, { parent: vendingGroup });
plane(0.86, 1.55, new THREE.MeshBasicMaterial({ map: vendingTexture, toneMapped: false }), 0, 1.04, 0.366, { parent: vendingGroup, renderOrder: 5 });
plane(0.62, 0.34, new THREE.MeshBasicMaterial({ color: 0xdff3e9, toneMapped: false }), 0, 1.76, 0.37, { parent: vendingGroup, renderOrder: 6 });
addContactShadow(-4.78, 3.34, 1.6, 1.3, 0.48, SIDEWALK_Y + 0.009);
addLightPool(-4.78, 3.85, 2.8, 2.2, 0x74d8e5, 0.18);
sprite(glowTexture, 0x81d9e9, -4.78, 1.1, 3.75, 2.8, 2.4, 0.14);
const vendingLight = new THREE.PointLight(0x88e2e7, 4.2, 4.5, 2);
vendingLight.position.set(-4.75, 1.25, 3.88);
world.add(vendingLight);

// umbrella stand by the door
const umbrellaStand = new THREE.Group();
umbrellaStand.position.set(3.82, 0.14, 3.22);
world.add(umbrellaStand);
cyl(0.17, 0.2, 0.38, 12, MAT.darkMetal, 0, 0.2, 0, { outline: true, parent: umbrellaStand });
const umbrellaColors = [0xd3624c, 0x3c8079, 0xead7a8, 0x385d7c];
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * TAU;
  const x = Math.cos(a) * 0.07;
  const z = Math.sin(a) * 0.07;
  const shaft = cyl(0.012, 0.012, 0.7, 6, MAT.metal, x, 0.63, z, { parent: umbrellaStand });
  shaft.rotation.z = Math.cos(a) * 0.12;
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.45, 8), toon(umbrellaColors[i]));
  canopy.position.set(x, 0.86, z);
  canopy.rotation.z = Math.cos(a) * 0.12;
  umbrellaStand.add(canopy);
}
addContactShadow(3.82, 3.22, 0.7, 0.7, 0.35, SIDEWALK_Y + 0.008);

// bike
const bike = new THREE.Group();
bike.position.set(4.18, 0.14, -3.55);
bike.rotation.z = -0.1;
world.add(bike);
const bikeMat = toon(0x1c4a58);
const tireMat = toon(0x10181d);
function wheel(x, z) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 24), tireMat);
  t.position.set(x, 0.37, z);
  t.rotation.y = Math.PI / 2;
  bike.add(t);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    tubeBetween(new THREE.Vector3(x, 0.37 + Math.sin(a) * 0.3, z - Math.cos(a) * 0.3), new THREE.Vector3(x, 0.37 - Math.sin(a) * 0.3, z + Math.cos(a) * 0.3), 0.007, MAT.metal, 3, bike);
  }
  return t;
}
wheel(0, -0.56);
wheel(0, 0.56);
const rear = new THREE.Vector3(0, 0.37, 0.56);
const front = new THREE.Vector3(0, 0.37, -0.56);
const seat = new THREE.Vector3(0, 0.88, 0.2);
const crank = new THREE.Vector3(0, 0.34, 0.06);
const head = new THREE.Vector3(0, 0.83, -0.43);
tubeBetween(rear, seat, 0.025, bikeMat, 4, bike);
tubeBetween(seat, crank, 0.026, bikeMat, 4, bike);
tubeBetween(crank, rear, 0.023, bikeMat, 4, bike);
tubeBetween(crank, head, 0.026, bikeMat, 4, bike);
tubeBetween(head, front, 0.022, bikeMat, 4, bike);
tubeBetween(seat, head, 0.022, bikeMat, 4, bike);
box(0.1, 0.035, 0.26, MAT.ink, 0, 0.91, 0.22, { parent: bike, outline: false });
tubeBetween(new THREE.Vector3(0, 0.93, 0.18), new THREE.Vector3(0, 0.88, -0.3), 0.018, MAT.metal, 4, bike);
const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 4, 12, Math.PI), MAT.metal);
handle.position.set(0, 0.96, -0.47);
handle.rotation.y = Math.PI / 2;
bike.add(handle);
box(0.3, 0.2, 0.24, MAT.metal, 0, 0.86, -0.65, { parent: bike, outline: true });
addContactShadow(4.18, -3.55, 1.4, 1.5, 0.4, SIDEWALK_Y + 0.008);

// recycling bins
const binGroup = new THREE.Group();
binGroup.position.set(4.26, 0.11, -5.44);
world.add(binGroup);
const binColors = [0x4c9b8b, 0xd3a24f, 0xbf5c4d];
for (let i = 0; i < 3; i++) {
  const g = new THREE.Group();
  g.position.set(0, 0, i * 0.52);
  binGroup.add(g);
  box(0.46, 0.66, 0.44, toon(binColors[i]), 0, 0.36, 0, { outline: true, parent: g });
  box(0.5, 0.05, 0.48, MAT.darkMetal, 0, 0.72, 0, { parent: g });
  const labelMat = new THREE.MeshBasicMaterial({ color: 0xf1ecd9, toneMapped: false });
  plane(0.3, 0.15, labelMat, 0, 0.43, 0.226, { parent: g, renderOrder: 5 });
  const label = addDecalPlane(signTexture(220, 100, (ctx, w, h) => {
    ctx.fillStyle = '#f2eddc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3d4542';
    ctx.font = '700 38px "Arial", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(['PET', 'CAN', 'PAPER'][i], w / 2, h / 2);
  }), 0.3, 0.14, 0, 0.43, 0.231, { parent: g, renderOrder: 6 });
}
addContactShadow(4.26, -4.92, 1.2, 1.8, 0.38, SIDEWALK_Y + 0.008);

// street lamp at the corner
const lampGroup = new THREE.Group();
lampGroup.position.set(4.55, 0.14, 4.38);
world.add(lampGroup);
cyl(0.07, 0.09, 4.35, 10, MAT.darkMetal, 0, 2.18, 0, { outline: true, parent: lampGroup });
cyl(0.2, 0.24, 0.16, 12, MAT.metal, 0, 0.08, 0, { parent: lampGroup });
const lampArm = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 4.22, 0),
  new THREE.Vector3(0.55, 4.48, 0),
  new THREE.Vector3(1.22, 4.42, 0),
]);
const lampArmMesh = new THREE.Mesh(new THREE.TubeGeometry(lampArm, 10, 0.045, 6, false), MAT.darkMetal);
lampGroup.add(lampArmMesh);
box(0.46, 0.1, 0.28, MAT.darkMetal, 1.35, 4.38, 0, { outline: true, parent: lampGroup });
const lampFace = plane(0.34, 0.16, new THREE.MeshBasicMaterial({ color: 0xe6f7ff, toneMapped: false }), 1.35, 4.31, 0, { rx: Math.PI / 2, parent: lampGroup, renderOrder: 4 });
sprite(glowTexture, 0xbfeaff, 1.35, 4.27, 0, 2.7, 2.7, 0.26, lampGroup);
const lampLight = new THREE.PointLight(0xb9e5ff, 18, 13, 1.75);
lampLight.position.set(5.9, 4.2, 4.38);
world.add(lampLight);
addLightPool(5.7, 4.6, 5.4, 3.8, 0x9ed7ee, 0.2, ROAD_Y + 0.012);
// street signs on lamp pole
addDecalPlane(streetNameTexture, 1.05, 0.3, 0, 2.9, 0.12, { parent: lampGroup, renderOrder: 5 });
addDecalPlane(streetNameTexture, 1.05, 0.3, 0.12, 2.9, 0, { ry: Math.PI / 2, parent: lampGroup, renderOrder: 5 });
box(1.1, 0.04, 0.03, MAT.metal, 0, 3.08, 0.12, { parent: lampGroup });

// traffic light across the side road
const trafficGroup = new THREE.Group();
trafficGroup.position.set(8.82, 0.14, -1.1);
world.add(trafficGroup);
cyl(0.06, 0.075, 4.1, 9, MAT.darkMetal, 0, 2.05, 0, { outline: true, parent: trafficGroup });
cyl(0.17, 0.2, 0.12, 10, MAT.metal, 0, 0.06, 0, { parent: trafficGroup });
const trafficArm = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 3.95, 0),
  new THREE.Vector3(-0.8, 4.14, 0),
  new THREE.Vector3(-1.9, 4.08, 0),
]);
const trafficArmMesh = new THREE.Mesh(new THREE.TubeGeometry(trafficArm, 10, 0.045, 6, false), MAT.darkMetal);
trafficGroup.add(trafficArmMesh);
const signalHousing = new THREE.Group();
signalHousing.position.set(-1.95, 4.02, 0);
trafficGroup.add(signalHousing);
box(0.85, 0.34, 0.24, MAT.darkMetal, 0, 0, 0, { outline: true, parent: signalHousing });
const signalLenses = [];
const signalGlows = [];
const signalColors = [0xff4e3f, 0xffc44c, 0x53dfb2];
for (let i = 0; i < 3; i++) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x1a2225, toneMapped: false });
  const lens = cyl(0.1, 0.1, 0.035, 16, mat, -0.27 + i * 0.27, 0, 0.135, { rx: Math.PI / 2, parent: signalHousing });
  signalLenses.push({ mesh: lens, mat });
  const g = sprite(glowTexture, signalColors[i], -0.27 + i * 0.27, 0, 0.22, 0.95, 0.95, 0, signalHousing);
  signalGlows.push(g);
}
// pedestrian signal on same pole
box(0.3, 0.56, 0.2, MAT.darkMetal, 0, 2.7, 0.15, { outline: true, parent: trafficGroup });
const pedRed = new THREE.MeshBasicMaterial({ color: 0x241615, toneMapped: false });
const pedGreen = new THREE.MeshBasicMaterial({ color: 0x153026, toneMapped: false });
cyl(0.07, 0.07, 0.03, 12, pedRed, 0, 2.83, 0.265, { rx: Math.PI / 2, parent: trafficGroup });
cyl(0.07, 0.07, 0.03, 12, pedGreen, 0, 2.6, 0.265, { rx: Math.PI / 2, parent: trafficGroup });
const trafficPool = addLightPool(7.0, -1.0, 3.3, 2.2, 0x73e0b2, 0.08, ROAD_Y + 0.012);

// guardrail near the crossing
const railGroup = new THREE.Group();
railGroup.position.set(-2.1, SIDEWALK_Y, 4.62);
world.add(railGroup);
for (let i = 0; i < 4; i++) {
  const x = -0.2 + i * 1.15;
  cyl(0.045, 0.05, 0.82, 8, MAT.cream, x, 0.41, 0, { parent: railGroup });
  cyl(0.035, 0.035, 0.05, 8, MAT.orange, x, 0.73, 0.055, { rx: Math.PI / 2, parent: railGroup });
}
for (const y of [0.34, 0.68]) {
  const rail = cyl(0.035, 0.035, 3.55, 8, MAT.cream, 1.53, y, 0, { rx: 0, rz: Math.PI / 2, parent: railGroup });
}
// rail at far corner
const railFar = new THREE.Group();
railFar.position.set(8.95, SIDEWALK_Y, 4.5);
world.add(railFar);
for (let i = 0; i < 3; i++) {
  cyl(0.04, 0.045, 0.78, 8, MAT.cream, 0, 0.39, -i * 0.9, { parent: railFar });
}
for (const y of [0.35, 0.66]) {
  cyl(0.03, 0.03, 1.95, 8, MAT.cream, 0, y, -0.9, { rx: Math.PI / 2, parent: railFar });
}

// utility pole with overhead wires
const utility = new THREE.Group();
utility.position.set(9.55, 0.14, 4.24);
world.add(utility);
cyl(0.15, 0.21, 7.25, 10, toon(0x666d69), 0, 3.63, 0, { outline: true, parent: utility });
cyl(0.28, 0.3, 0.18, 12, MAT.concrete, 0, 0.07, 0, { parent: utility });
for (let i = 0; i < 3; i++) {
  box(1.6, 0.09, 0.11, MAT.darkMetal, 0, 6.3 + i * 0.32, 0, { outline: true, parent: utility });
  for (let j = -1; j <= 1; j += 2) {
    cyl(0.035, 0.05, 0.12, 8, MAT.paper, j * 0.63, 6.39 + i * 0.32, 0, { parent: utility });
  }
}
cyl(0.28, 0.28, 0.85, 12, toon(0x6e7370), 0, 5.38, 0.14, { parent: utility });
cyl(0.08, 0.08, 0.2, 8, MAT.darkMetal, 0, 4.9, 0, { parent: utility });
// pole posters
addDecalPlane(signTexture(420, 280, (ctx, w, h) => {
  ctx.fillStyle = '#efe9d8';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#cb5d45';
  ctx.font = '900 42px "Arial Black", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('星見町', w / 2, 68);
  ctx.fillStyle = '#47645f';
  ctx.font = '600 24px "Arial", sans-serif';
  ctx.fillText('AUTUMN FESTA', w / 2, 122);
  ctx.fillStyle = '#d4a24d';
  ctx.beginPath();
  ctx.arc(w / 2, 195, 42, 0, TAU);
  ctx.fill();
}), 0.55, 0.37, 0.165, 2.55, 0, { ry: Math.PI / 2, parent: utility, renderOrder: 5 });
// bus stop sign
const busGroup = new THREE.Group();
busGroup.position.set(9.52, 0.14, 9.62);
world.add(busGroup);
cyl(0.045, 0.05, 2.35, 8, MAT.metal, 0, 1.18, 0, { parent: busGroup });
addDecalPlane(busStopTexture, 0.62, 0.36, 0, 2.15, 0.05, { parent: busGroup, renderOrder: 5 });

// overhead wires
function wire(points, radius = 0.014, color = 0x0a1218, parent = world) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 32, radius, 4, false);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  parent.add(mesh);
  return mesh;
}
const wireStart = new THREE.Vector3(9.40, 6.75, 4.24);
const wireEnd = new THREE.Vector3(-5.6, 6.1, -6.1);
for (let i = 0; i < 3; i++) {
  wire([
    wireStart.clone().add(new THREE.Vector3(0, i * 0.12, -i * 0.18)),
    new THREE.Vector3(3.4, 6.0 - i * 0.1, 1.4 - i * 0.25),
    new THREE.Vector3(-1.0, 5.55 - i * 0.08, -2.8 - i * 0.25),
    new THREE.Vector3(-5.6, 6.1 - i * 0.1, -6.1 - i * 0.1),
  ], 0.012, 0x080f14);
}
wire([new THREE.Vector3(9.67, 5.85, 4.24), new THREE.Vector3(9.88, 5.2, 2.4), new THREE.Vector3(9.48, 4.7, 0.0)], 0.011);
wire([new THREE.Vector3(9.32, 6.15, 4.2), new THREE.Vector3(8.82, 5.3, 5.8), new THREE.Vector3(7.55, 5.1, 8.8)], 0.01);
// service drop to the store
wire([new THREE.Vector3(8.8, 6.1, 3.8), new THREE.Vector3(5.4, 5.3, 3.6), new THREE.Vector3(3.6, 4.7, 3.0)], 0.01);

// small pole lamp & hanging cable
const dropCable = wire([new THREE.Vector3(9.47, 5.3, 4.2), new THREE.Vector3(9.55, 4.4, 4.18)], 0.008);
const poleLamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc477, toneMapped: false }));
poleLamp.position.set(9.55, 4.32, 4.18);
world.add(poleLamp);
sprite(glowTexture, 0xffb45f, 9.55, 4.32, 4.2, 0.95, 0.95, 0.17);

// parked kei van
const van = new THREE.Group();
van.position.set(7.72, -0.06, -4.42);
world.add(van);
const vanBody = toon(0xc9c8b8);
box(1.25, 0.88, 2.2, vanBody, 0, 0.65, 0, { outline: true, parent: van });
box(1.2, 0.45, 1.45, vanBody, 0, 1.25, -0.1, { outline: true, parent: van });
box(1.12, 0.3, 1.2, new THREE.MeshBasicMaterial({ color: 0x273d49, toneMapped: false }), 0, 1.29, -0.1, { parent: van, outline: false });
for (const z of [-0.65, 0.65]) {
  for (const x of [-0.62, 0.62]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), MAT.ink);
    w.position.set(x, 0.33, z);
    w.rotation.z = Math.PI / 2;
    van.add(w);
  }
}
for (const x of [-0.42, 0.42]) {
  plane(0.16, 0.1, new THREE.MeshBasicMaterial({ color: 0xff7251, toneMapped: false }), x, 0.68, 1.11, { parent: van, renderOrder: 5 });
}
plane(0.46, 0.11, new THREE.MeshBasicMaterial({ color: 0xf0e6c6, toneMapped: false }), 0, 0.54, -1.11, { parent: van, renderOrder: 5 });
addContactShadow(7.72, -4.42, 2.2, 3.0, 0.42, ROAD_Y + 0.015);
addLightPool(7.72, -2.8, 2.4, 2.2, 0xff6c50, 0.08, ROAD_Y + 0.012);


// bench by the far-side bus stop
const bench = new THREE.Group();
bench.position.set(9.02, SIDEWALK_Y, 8.73);
bench.rotation.y = Math.PI / 2;
world.add(bench);
for (const x of [-0.52, 0.52]) {
  box(0.05, 0.42, 0.34, MAT.darkMetal, x, 0.21, 0, { parent: bench });
  box(0.06, 0.58, 0.055, MAT.darkMetal, x, 0.62, 0.16, { parent: bench });
}
for (let i = 0; i < 3; i++) {
  box(1.16, 0.055, 0.11, MAT.wood, 0, 0.46, -0.1 + i * 0.13, { outline: true, parent: bench });
}
for (let i = 0; i < 2; i++) {
  box(1.12, 0.09, 0.05, MAT.wood, 0, 0.68 + i * 0.17, 0.185, { parent: bench });
}
addContactShadow(9.02, 8.73, 1.0, 1.4, 0.28, SIDEWALK_Y + 0.008);

// small planters and shrubs soften the far corner
function planter(x, z, w, d, h = 0.38) {
  box(w, h, d, MAT.concrete, x, h / 2 + SIDEWALK_Y, z, { outline: true, parent: world });
  const shrubMat = toon(0x294e42);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(randRange(0.18, 0.3), 0), shrubMat);
    leaf.position.set(x + randRange(-w * 0.3, w * 0.3), h + SIDEWALK_Y + randRange(0.12, 0.45), z + randRange(-d * 0.3, d * 0.3));
    world.add(leaf);
  }
}
planter(9.35, 7.2, 1.0, 0.9, 0.4);
planter(-8.95, 4.35, 1.0, 0.8, 0.34);

// little bollards at the corner
for (let i = 0; i < 3; i++) {
  cyl(0.06, 0.07, 0.65, 8, MAT.cream, 5.35 + i * 0.9, 0.465, 10.08, { outline: true });
  cyl(0.065, 0.065, 0.06, 8, MAT.orange, 5.35 + i * 0.9, 0.62, 10.08, { parent: world });
}

/* -------------------------------------------------------------------------
   Lighting
   ------------------------------------------------------------------------- */

scene.add(new THREE.HemisphereLight(0x668bbd, 0x090e14, 0.78));
const keyLight = new THREE.DirectionalLight(0xb8d2f4, 1.05);
keyLight.position.set(-8, 16, 11);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x5f89b8, 0.42);
rimLight.position.set(12, 8, -10);
scene.add(rimLight);
const fillLight = new THREE.AmbientLight(0x2d3e56, 0.42);
scene.add(fillLight);

const signLight = new THREE.PointLight(0xffb668, 6.2, 8, 1.8);
signLight.position.set(-0.4, 3.7, 3.8);
world.add(signLight);
const underAwningLight = new THREE.PointLight(0xffa95f, 3.8, 6, 1.8);
underAwningLight.position.set(-0.2, 2.6, 3.7);
world.add(underAwningLight);
const alleyAmbient = new THREE.PointLight(0x68a0b8, 2.2, 6, 2);
alleyAmbient.position.set(-6.8, 4.2, -2.4);
world.add(alleyAmbient);

/* -------------------------------------------------------------------------
   Rain, drips, ripples, signage animation
   ------------------------------------------------------------------------- */

const RAIN_COUNT = 1050;
const rainPositions = new Float32Array(RAIN_COUNT * 6);
const rainDrops = [];
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rainMat = new THREE.LineBasicMaterial({
  color: 0x9ecbe8,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
});
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
world.add(rain);
reflectionExclude.push(rain);

const coveredZones = [
  { x0: -4.28, x1: 3.7, z0: -6.1, z1: 2.95 }, // store
  { x0: -4.15, x1: 3.72, z0: 2.85, z1: 4.34 }, // awning
];
function isCovered(x, z) {
  for (const c of coveredZones) {
    if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return true;
  }
  return false;
}
function resetDrop(d) {
  let x;
  let z;
  let guard = 0;
  do {
    x = randRange(-10.2, 10.2);
    z = randRange(-10.2, 10.2);
    guard++;
  } while (isCovered(x, z) && guard < 24);
  d.x = x;
  d.z = z;
  d.y = randRange(6.5, 13.5);
  d.speed = randRange(8.5, 13.5);
  d.len = randRange(0.28, 0.7);
  d.phase = randRange(0, TAU);
}
for (let i = 0; i < RAIN_COUNT; i++) {
  const d = { x: 0, z: 0, y: 0, speed: 0, len: 0, phase: 0 };
  resetDrop(d);
  d.y = randRange(0.4, 13.0);
  rainDrops.push(d);
}

function updateRain(dt, t) {
  const wind = 0.16 + Math.sin(t * 0.17) * 0.035;
  for (let i = 0; i < RAIN_COUNT; i++) {
    const d = rainDrops[i];
    d.y -= d.speed * dt;
    d.x += wind * dt;
    if (d.y < 0.12) {
      resetDrop(d);
      d.y = randRange(8.5, 13.5);
    }
    if (d.x > 10.4) d.x = -10.3;
    const sway = Math.sin(t * 0.8 + d.phase) * 0.015;
    const i6 = i * 6;
    rainPositions[i6 + 0] = d.x + wind * d.len * 0.42 + sway;
    rainPositions[i6 + 1] = d.y + d.len;
    rainPositions[i6 + 2] = d.z;
    rainPositions[i6 + 3] = d.x;
    rainPositions[i6 + 4] = d.y;
    rainPositions[i6 + 5] = d.z;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

// awning drips and splash rings
const dripGroup = new THREE.Group();
world.add(dripGroup);
const dripMaterial = new THREE.MeshBasicMaterial({ color: 0xa9d8eb, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
const dripGeo = new THREE.SphereGeometry(0.025, 5, 4);
const drips = [];
const DRIP_COUNT = 12;
for (let i = 0; i < DRIP_COUNT; i++) {
  const mesh = new THREE.Mesh(dripGeo, dripMaterial);
  dripGroup.add(mesh);
  drips.push({
    mesh,
    x: -3.75 + (i / (DRIP_COUNT - 1)) * 7.0,
    z: AWNING_Z + (i % 3) * 0.02,
    y: 2.7,
    speed: randRange(2.1, 3.2),
    wait: randRange(0.2, 2.5),
    active: false,
  });
}
const ripples = [];
const rippleGeo = new THREE.RingGeometry(0.04, 0.05, 20);
const rippleMatBase = new THREE.MeshBasicMaterial({
  color: 0xbce9f2,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
});
for (let i = 0; i < 16; i++) {
  const mat = rippleMatBase.clone();
  const mesh = new THREE.Mesh(rippleGeo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.visible = false;
  world.add(mesh);
  ripples.push({ mesh, t: 0, active: false });
}
let rippleCursor = 0;
function spawnRipple(x, z, y = SIDEWALK_Y + 0.012) {
  const r = ripples[rippleCursor];
  rippleCursor = (rippleCursor + 1) % ripples.length;
  r.mesh.position.set(x, y, z);
  r.mesh.scale.setScalar(1);
  r.mesh.material.opacity = 0.5;
  r.mesh.visible = true;
  r.active = true;
  r.t = 0;
}
function updateDrips(dt) {
  for (const d of drips) {
    if (!d.active) {
      d.wait -= dt;
      if (d.wait <= 0) {
        d.active = true;
        d.y = 2.68;
        d.mesh.visible = true;
      }
    } else {
      d.y -= d.speed * dt;
      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.scale.set(1, 1.8, 1);
      if (d.y < SIDEWALK_Y + 0.04) {
        spawnRipple(d.x, d.z);
        d.active = false;
        d.mesh.visible = false;
        d.wait = randRange(0.8, 3.2);
      }
    }
  }
  for (const r of ripples) {
    if (!r.active) continue;
    r.t += dt;
    const p = r.t / 0.9;
    if (p >= 1) {
      r.active = false;
      r.mesh.visible = false;
      continue;
    }
    r.mesh.scale.setScalar(1 + p * 8.5);
    r.mesh.material.opacity = (1 - p) * 0.48;
  }
}

// traffic light cycle
const trafficState = { index: 2 };
function updateTraffic(t) {
  const cycle = t % 18;
  const index = cycle < 8 ? 2 : cycle < 10.5 ? 1 : 0;
  if (index !== trafficState.index) {
    trafficState.index = index;
    for (let i = 0; i < 3; i++) {
      signalLenses[i].mat.color.setHex(i === index ? signalColors[i] : 0x1a2225);
      signalGlows[i].material.opacity = i === index ? 0.25 : 0;
    }
    trafficPool.material.color.setHex(signalColors[index]);
    trafficPool.material.opacity = 0.08;
  }
  // blinking glow for the active lamp
  signalLenses[index].mat.color.setHex(signalColors[index]);
  signalGlows[index].material.opacity = 0.18 + 0.08 * (0.5 + 0.5 * Math.sin(t * 5.2));
  // pedestrian lamp: red when cars are red, otherwise green
  pedRed.color.setHex(index === 0 ? 0xff594c : 0x241615);
  pedGreen.color.setHex(index === 0 ? 0x153026 : 0x46dcb0);
}

// signage flicker / subtle life
function updateSigns(t) {
  const flicker = 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(t * 0.73)) + 0.035 * Math.sin(t * 17.7);
  signLight.intensity = 6.2 * flicker;
  verticalGlow.material.opacity = 0.08 + 0.035 * flicker;
  frontSignMat.color.setScalar(0.94 + 0.06 * flicker);
  sideSignMat.color.setScalar(0.94 + 0.06 * flicker);
  vMatFront.color.setScalar(0.93 + 0.08 * flicker);
  coolerLight.intensity = 2.6 + Math.sin(t * 1.7) * 0.18;
}

// automatic doors
function updateDoors(t) {
  const cycle = t % 19;
  let open = 0;
  if (cycle > 3.0 && cycle < 4.2) open = smoothstep(3.0, 4.2, cycle);
  else if (cycle >= 4.2 && cycle < 11.0) open = 1;
  else if (cycle >= 11.0 && cycle < 12.2) open = 1 - smoothstep(11.0, 12.2, cycle);
  doorPanels.forEach((p) => {
    p.group.position.x = p.side * open * 0.68;
  });
}

// subtle interior life: clock hand
function updateClock(t) {
  clockHand.rotation.z = -t * 0.035;
}

/* -------------------------------------------------------------------------
   View presets / debug API
   ------------------------------------------------------------------------- */

let currentBaseFov = 35;
function updateAspectFov() {
  const referenceAspect = 1.6;
  const aspect = Math.max(0.2, camera.aspect);
  if (aspect < referenceAspect) {
    const halfHorizontal = Math.atan(
      Math.tan(THREE.MathUtils.degToRad(currentBaseFov) * 0.5) * referenceAspect
    );
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfHorizontal) / aspect));
  } else {
    camera.fov = currentBaseFov;
  }
  camera.updateProjectionMatrix();
}

const VIEWS = {
  default: {
    pos: new THREE.Vector3(19.65, 27.11, 27.14),
    target: new THREE.Vector3(0, -1.6, 0.2),
    fov: 33,
  },
  corner: {
    pos: new THREE.Vector3(11.0, 4.7, 10.0),
    target: new THREE.Vector3(1.0, 1.65, 0.1),
    fov: 42,
  },
  interior: {
    pos: new THREE.Vector3(3.0, 1.85, 2.3),
    target: new THREE.Vector3(-2.6, 0.95, -3.35),
    fov: 56,
  },
  top: {
    pos: new THREE.Vector3(0.2, 37.0, 13.4),
    target: new THREE.Vector3(0.0, 0.2, 0.2),
    fov: 34,
  },
};

function applyView(name, { immediate = true } = {}) {
  const v = VIEWS[name] || VIEWS.default;
  camera.position.copy(v.pos);
  currentBaseFov = v.fov;
  updateAspectFov();
  controls.target.copy(v.target);
  controls.update();
  if (immediate) {
    controls.update();
  }
}

const params = new URLSearchParams(window.location.search);
const requestedView = params.get('view');
if (requestedView && VIEWS[requestedView]) {
  applyView(requestedView);
} else {
  applyView('default');
}

window.__RAINY_CLEAN__ = {
  scene,
  camera,
  controls,
  renderer,
  applyView,
  get stats() {
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      points: renderer.info.render.points,
      lines: renderer.info.render.lines,
      dpr: renderer.getPixelRatio(),
      size: { width: window.innerWidth, height: window.innerHeight },
    };
  },
  setView(name) {
    applyView(name);
  },
  setTime(seconds) {
    elapsed = Math.max(0, Number(seconds) || 0);
  },
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return {
      x: ((v.x + 1) / 2) * window.innerWidth,
      y: ((1 - v.y) / 2) * window.innerHeight,
      ndc: [v.x, v.y, v.z],
    };
  },
  screenBounds() {
    const pts = [
      [-10.5, -0.05, -10.5], [10.5, -0.05, -10.5],
      [-10.5, -0.05, 10.5], [10.5, -0.05, 10.5],
      [-10.5, 0, -10.5], [10.5, 0, -10.5],
      [-10.5, 0, 10.5], [10.5, 0, 10.5],
    ];
    let minX = 1;
    let minY = 1;
    let maxX = -1;
    let maxY = -1;
    const v = new THREE.Vector3();
    for (const [x, y, z] of pts) {
      v.set(x, y, z).project(camera);
      minX = Math.min(minX, v.x);
      maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y);
      maxY = Math.max(maxY, v.y);
    }
    return { minX, maxX, minY, maxY, inside: minX > -1 && maxX < 1 && minY > -1 && maxY < 1 };
  },
};

/* -------------------------------------------------------------------------
   Resize and render loop
   ------------------------------------------------------------------------- */

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  updateAspectFov();
  const cap = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2_500_000 / Math.max(1, w * h)));
  renderer.setPixelRatio(clamp(cap, 0.85, 1.5));
  renderer.setSize(w, h, false);
  resizeReflection();
}
window.addEventListener('resize', resize, { passive: true });
resize();

function renderReflection() {
  updateReflectionCamera();
  const visibility = reflectionExclude.map((o) => o.visible);
  reflectionExclude.forEach((o) => (o.visible = false));
  puddleGroup.visible = false;
  dripGroup.visible = false;
  renderer.setRenderTarget(reflectionTarget);
  renderer.clear();
  renderer.render(scene, mirrorCamera);
  renderer.setRenderTarget(null);
  reflectionExclude.forEach((o, i) => (o.visible = visibility[i]));
  puddleGroup.visible = true;
  dripGroup.visible = true;
}

// clamp the orbit target so panning cannot escape the diorama
const targetClamp = { x: 3.2, zMin: -3.6, zMax: 3.6, yMin: -1.6, yMax: 2.35 };
function constrainTarget() {
  const before = controls.target.clone();
  controls.target.x = clamp(controls.target.x, -targetClamp.x, targetClamp.x);
  controls.target.y = clamp(controls.target.y, targetClamp.yMin, targetClamp.yMax);
  controls.target.z = clamp(controls.target.z, targetClamp.zMin, targetClamp.zMax);
  const delta = controls.target.clone().sub(before);
  if (delta.lengthSq() > 1e-9) camera.position.add(delta);
}

let lastTime = performance.now();
let elapsed = 0;
let frameCount = 0;
let fpsWindowStart = performance.now();
let measuredFps = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;
  frameCount++;

  updateRain(dt, elapsed);
  updateDrips(dt);
  updateDoors(elapsed);
  updateTraffic(elapsed);
  updateSigns(elapsed);
  updateClock(elapsed);
  groundUniforms.uTime.value = elapsed;
  puddleUniforms.uTime.value = elapsed;
  rainGlassTexture.offset.y = (elapsed * 0.028) % 1;
  rainGlassTexture.offset.x = Math.sin(elapsed * 0.045) * 0.012;

  controls.update();
  constrainTarget();
  controls.update();
  if (camera.position.y < 1.05) {
    camera.position.y = 1.05;
    camera.lookAt(controls.target);
  }

  renderReflection();

  renderer.render(scene, camera);

  if (now - fpsWindowStart > 1000) {
    measuredFps = Math.round((frameCount * 1000) / (now - fpsWindowStart));
    frameCount = 0;
    fpsWindowStart = now;
  }
}

requestAnimationFrame(animate);

// expose some helper info without any on-screen UI
Object.defineProperty(window.__RAINY_CLEAN__, 'fps', {
  get: () => measuredFps,
});

// keep the title honest (not UI)
document.title = 'HOSHIMI MART — Rainy Night';
