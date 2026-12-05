import * as THREE from 'three';
import { GlowSpot, PALETTE, STREET } from './config';
import { MarketPainter } from './geometry';
import { MarketMaterials } from './materials';
import { MarketTextures } from './textures';

interface BuildingSpec {
  side: -1 | 1;
  z0: number;
  z1: number;
  h: number;
  depth: number;
  wall: number;
  trim: number;
  floors: number;
  storefront: 'shutter' | 'door' | 'bar' | 'stair';
  balcony?: boolean;
  roofTank?: boolean;
  antenna?: boolean;
  neon?: 'bar' | 'tea' | 'night' | 'music' | 'hotel' | 'soup';
  seed: number;
}

const LEFT: BuildingSpec[] = [
  { side: -1, z0: -9.86, z1: -6.12, h: 5.58, depth: 4.28, wall: 0x5b706d, trim: 0x354743, floors: 3, storefront: 'bar', balcony: true, roofTank: true, neon: 'bar', seed: 1 },
  { side: -1, z0: -6.12, z1: -2.2, h: 4.32, depth: 4.08, wall: 0x837061, trim: 0x4a3831, floors: 2, storefront: 'shutter', roofTank: false, antenna: true, neon: 'tea', seed: 2 },
  { side: -1, z0: -2.2, z1: 1.45, h: 5.18, depth: 4.48, wall: 0x746054, trim: 0x46322b, floors: 3, storefront: 'door', balcony: true, roofTank: true, neon: 'soup', seed: 3 },
  { side: -1, z0: 1.45, z1: 5.36, h: 4.46, depth: 4.02, wall: 0x71807a, trim: 0x3d4845, floors: 2, storefront: 'shutter', balcony: true, antenna: true, seed: 4 },
  { side: -1, z0: 5.36, z1: 8.62, h: 4.96, depth: 4.62, wall: 0x647587, trim: 0x39434f, floors: 2, storefront: 'stair', roofTank: true, neon: 'hotel', seed: 5 }
];

const RIGHT: BuildingSpec[] = [
  { side: 1, z0: -9.86, z1: -6.02, h: 5.06, depth: 4.36, wall: 0x80685b, trim: 0x4d372e, floors: 2, storefront: 'shutter', balcony: true, antenna: true, neon: 'music', seed: 6 },
  { side: 1, z0: -6.02, z1: -2.02, h: 5.56, depth: 4.55, wall: 0x60707d, trim: 0x333d45, floors: 3, storefront: 'bar', roofTank: true, neon: 'tea', seed: 7 },
  { side: 1, z0: -2.02, z1: 1.72, h: 4.4, depth: 4.18, wall: 0x897b69, trim: 0x4f4237, floors: 2, storefront: 'shutter', balcony: true, antenna: true, seed: 8 },
  { side: 1, z0: 1.72, z1: 5.58, h: 5.28, depth: 4.5, wall: 0x72564f, trim: 0x422f2b, floors: 3, storefront: 'door', balcony: true, roofTank: true, neon: 'soup', seed: 9 },
  { side: 1, z0: 5.58, z1: 8.64, h: 4.44, depth: 4.12, wall: 0x6d796f, trim: 0x3a433a, floors: 2, storefront: 'bar', roofTank: true, antenna: true, seed: 10 }
];

const WINDOW_TINTS = [0xffd99a, 0xffc883, 0xffe8bb, 0xe3a263, 0xffd08c];

function windowIsLit(seed: number, floor: number, index: number): boolean {
  const n = Math.sin(seed * 17.13 + floor * 8.7 + index * 3.1) * 43758.5453;
  return n - Math.floor(n) > 0.37;
}

function addWindow(
  p: MarketPainter,
  side: -1 | 1,
  faceX: number,
  z: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  index: number,
  floor: number,
  glowSpots: GlowSpot[]
): void {
  const lit = windowIsLit(seed, floor, index);
  const x = side * (faceX - 0.03);
  const frame = 0x2f2822;
  p.box(0.15, h + 0.26, w + 0.28, x, y, z, frame, 'matte');
  p.box(0.18, 0.07, w + 0.44, side * (faceX - 0.12), y - h / 2 - 0.09, z, 0x453a30, 'matte');
  // 窗台下的滴水和一块旧水渍
  p.box(0.24, 0.035, w + 0.34, side * (faceX - 0.19), y - h / 2 - 0.14, z, 0x6c5c4b, 'matte');

  if (lit) {
    const tint = WINDOW_TINTS[(seed + floor * 2 + index) % WINDOW_TINTS.length];
    p.box(0.035, h, w, side * (faceX - 0.075), y, z, tint, 'window');
    // 加一层窗内暖雾，避免窗只是一块色片
    p.box(0.018, h * 0.36, w * 0.82, side * (faceX - 0.09), y + h * 0.1, z, 0xffefc9, 'window');
    if (index === 0 || (seed + index) % 3 === 0) {
      glowSpots.push({
        x: side * (faceX - 0.42),
        y,
        z,
        color: 0xffbd78,
        size: Math.max(w, h) * 2.8,
        strength: 0.2,
        phase: (seed * 3.7 + floor + index) % 6.28
      });
    }
  } else {
    p.box(0.04, h, w, side * (faceX - 0.055), y, z, 0x1d2731, 'glossy');
    p.box(0.015, h * 0.22, w * 0.7, side * (faceX - 0.09), y + h * 0.22, z, 0x54606e, 'glossy');
  }

  // 木窗棂
  p.box(0.045, h + 0.02, 0.045, side * (faceX - 0.12), y, z, frame, 'matte');
  p.box(0.04, 0.04, w + 0.02, side * (faceX - 0.12), y + h * 0.12, z, frame, 'matte');

  // 一半窗子拉起旧窗帘 / 放一盆小植物
  if ((seed + floor * 3 + index) % 4 === 0) {
    p.box(0.018, h * 0.58, w * 0.26, side * (faceX - 0.083), y - h * 0.17, z - w * 0.29, 0xc9a87f, 'cloth');
  }
  if ((seed + index) % 5 === 0) {
    p.box(0.25, 0.13, 0.34, side * (faceX - 0.29), y - h / 2 - 0.25, z + w * 0.27, 0x6b4d36, 'matte');
    for (let k = 0; k < 3; k++) {
      p.sphere(0.12, side * (faceX - 0.29), y - h / 2 - 0.13 + k * 0.025, z + w * 0.2 + k * 0.09, 0x486b51, 'matte', 7, 5);
    }
  }
}

function addAC(
  p: MarketPainter,
  side: -1 | 1,
  faceX: number,
  z: number,
  y: number,
  scale = 1
): void {
  const x = side * (faceX - 0.32);
  p.rounded(0.38 * scale, 0.56 * scale, 0.84 * scale, 0.055, x, y, z, 0xb7b3a6, 'matte', 0, 0, 0, 1);
  p.box(0.4 * scale, 0.06, 0.72 * scale, x - side * 0.02, y - 0.19 * scale, z, 0x89877f, 'matte');
  // 风扇口
  p.cyl(0.2 * scale, 0.2 * scale, 0.03, 20, side * (faceX - 0.52), y + 0.05, z, 0x3a3d3c, 'glossy', 0, 0, Math.PI / 2);
  p.cyl(0.17 * scale, 0.17 * scale, 0.035, 20, side * (faceX - 0.54), y + 0.05, z, 0x5a5d59, 'glossy', 0, 0, Math.PI / 2);
  for (let k = -1; k <= 1; k++) {
    p.box(0.012, 0.28 * scale, 0.02, side * (faceX - 0.56), y + 0.05, z + k * 0.09, 0x2d3131, 'matte');
  }
  // 支架与冷媒管
  p.box(0.48, 0.055, 0.1, side * (faceX - 0.18), y - 0.32, z, 0x4e4d49, 'matte');
  p.cyl(0.025, 0.025, 0.7, 6, side * (faceX - 0.08), y - 0.45, z + 0.26, 0x4f4c46, 'matte');
}

function addBalcony(
  p: MarketPainter,
  side: -1 | 1,
  faceX: number,
  z: number,
  width: number,
  y: number,
  seed: number
): void {
  const x = side * (faceX - 0.38);
  p.box(0.86, 0.075, width, x, y, z, 0x6f5c4a, 'matte');
  p.box(0.06, 0.5, width + 0.1, side * (faceX - 0.79), y + 0.28, z, 0x453832, 'matte');
  p.box(0.06, 0.06, width + 0.1, side * (faceX - 0.79), y + 0.55, z, 0x5d4b3d, 'matte');
  const bars = Math.max(4, Math.round(width * 6));
  for (let i = 0; i <= bars; i++) {
    const zz = z - width / 2 + (i / bars) * width;
    p.box(0.025, 0.5, 0.025, side * (faceX - 0.79), y + 0.29, zz, 0x4a3b33, 'matte');
  }
  // 木架上晾着的衣服
  if (seed % 2 === 0) {
    p.stick(
      new THREE.Vector3(side * (faceX - 0.34), y + 1.1, z - width * 0.42),
      new THREE.Vector3(side * (faceX - 0.34), y + 1.1, z + width * 0.42),
      0.015,
      0x6c5a46
    );
    const cloths = [0xbba38e, 0x8da3a0, 0xc38c79];
    for (let i = 0; i < 3; i++) {
      const zz = z - width * 0.3 + i * width * 0.28;
      p.box(0.035, 0.55 + (i % 2) * 0.22, 0.36, side * (faceX - 0.32), y + 0.8, zz, cloths[i], 'cloth');
    }
  }
  // 阳台花盆
  p.box(0.28, 0.26, 0.36, side * (faceX - 0.55), y + 0.2, z + width * 0.3, 0x76513a, 'matte');
  for (let k = 0; k < 4; k++) {
    p.sphere(0.1, side * (faceX - 0.55), y + 0.36 + (k % 2) * 0.08, z + width * 0.3 - 0.1 + k * 0.06, k % 2 ? 0x527552 : 0x3f6248, 'matte', 7, 5);
  }
}

function addTank(
  p: MarketPainter,
  x: number,
  y: number,
  z: number,
  r: number,
  color: number
): void {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    p.box(0.07, 0.55, 0.07, x + Math.cos(a) * r * 0.65, y + 0.2, z + Math.sin(a) * r * 0.65, 0x5b5750, 'matte');
  }
  p.cyl(r, r, r * 1.5, 16, x, y + 0.82, z, color, 'matte');
  p.cyl(r * 0.94, r * 0.94, 0.06, 16, x, y + 0.82 + r * 0.78, z, 0x9c978b, 'glossy');
  p.cyl(r * 0.22, r * 0.22, 0.07, 12, x, y + 0.82 + r * 0.84, z, 0x625f57, 'matte');
  p.box(r * 1.4, 0.06, 0.08, x, y + 0.55, z + r * 0.9, 0x56524b, 'matte');
}

function addAntenna(
  p: MarketPainter,
  x: number,
  baseY: number,
  z: number,
  h: number,
  seed: number
): void {
  p.stick(new THREE.Vector3(x, baseY, z), new THREE.Vector3(x + 0.05, baseY + h, z - 0.04), 0.022, 0x6b6b66);
  for (let i = 0; i < 3; i++) {
    const yy = baseY + h * (0.45 + i * 0.17);
    p.stick(new THREE.Vector3(x - 0.36 + i * 0.05, yy, z), new THREE.Vector3(x + 0.34, yy + 0.02, z), 0.014, 0x77746b);
  }
  p.wire(
    new THREE.Vector3(x - 0.36, baseY + h * 0.62, z),
    new THREE.Vector3(x - 1.5, baseY + h * 0.52, z + 1.2),
    0.05,
    0.008,
    0x2a2826
  );
  if (seed % 2 === 0) {
    p.torus(0.2, 0.025, 6, 18, x + 0.42, baseY + h * 0.58, z, 0xb2ab9b, 'matte', 0.3, 0.3, 0);
  }
}

function addWallLamp(
  p: MarketPainter,
  side: -1 | 1,
  faceX: number,
  z: number,
  y: number,
  glowSpots: GlowSpot[],
  strength = 1
): void {
  p.box(0.2, 0.05, 0.06, side * (faceX - 0.16), y + 0.24, z, 0x42362d, 'matte');
  p.stick(
    new THREE.Vector3(side * (faceX - 0.26), y + 0.24, z),
    new THREE.Vector3(side * (faceX - 0.62), y + 0.1, z),
    0.018,
    0x4a3d32
  );
  p.cone(0.19, 0.19, 10, side * (faceX - 0.62), y + 0.06, z, 0x6e4c32, 'matte');
  p.sphere(0.08, side * (faceX - 0.62), y - 0.04, z, 0xffe1a0, 'window', 8, 6);
  glowSpots.push({
    x: side * (faceX - 0.66),
    y: y - 0.02,
    z,
    color: 0xffbd74,
    size: 1.15,
    strength: 0.38 * strength,
    phase: (z * 0.73 + y) % 6.28
  });
}

function addClothAwning(
  p: MarketPainter,
  side: -1 | 1,
  faceX: number,
  z: number,
  width: number,
  y: number,
  colorA: number,
  colorB: number
): void {
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    const z0 = z - width / 2 + (i / stripes) * width;
    const w = width / stripes + 0.01;
    p.box(
      0.88,
      0.035,
      w,
      side * (faceX - 0.42),
      y,
      z0 + w / 2,
      i % 2 ? colorB : colorA,
      'cloth',
      0,
      0,
      side * -0.12
    );
  }
  // 前缘的波浪形小垂布
  for (let i = 0; i < 5; i++) {
    const zz = z - width / 2 + 0.18 + (i / 4) * (width - 0.36);
    p.box(0.02, 0.19, 0.1, side * (faceX - 0.84), y - 0.13, zz, colorA, 'cloth', 0, 0, 0.06);
  }
  // 支撑杆
  for (const end of [-1, 1]) {
    p.stick(
      new THREE.Vector3(side * (faceX - 0.08), y + 0.08, z + end * (width / 2 - 0.12)),
      new THREE.Vector3(side * (faceX - 0.83), y - 0.16, z + end * (width / 2 - 0.12)),
      0.018,
      0x514336
    );
  }
}

function addStorefront(
  p: MarketPainter,
  side: -1 | 1,
  faceX: number,
  spec: BuildingSpec,
  glowSpots: GlowSpot[]
): void {
  const midZ = (spec.z0 + spec.z1) / 2;
  const width = Math.min(2.65, (spec.z1 - spec.z0) * 0.66);
  const z1 = midZ + width / 2;
  const z0 = midZ - width / 2;
  if (spec.storefront === 'shutter') {
    p.box(0.22, 2.0, width + 0.24, side * (faceX - 0.05), 1.18, midZ, 0x34322e, 'matte');
    for (let i = 0; i < 15; i++) {
      const y = 0.3 + (i / 15) * 1.65;
      p.box(0.07, 0.075, width, side * (faceX - 0.17), y, midZ, i % 2 ? 0x77786f : 0x6c6d66, 'glossy');
    }
    p.box(0.16, 2.2, 0.09, side * (faceX - 0.13), 1.2, z0 - 0.04, 0x2e2b28, 'matte');
    p.box(0.16, 2.2, 0.09, side * (faceX - 0.13), 1.2, z1 + 0.04, 0x2e2b28, 'matte');
    p.box(0.05, 0.44, 0.72, side * (faceX - 0.2), 1.46, midZ + 0.58, 0x5f5c55, 'matte');
    addClothAwning(p, side, faceX, midZ, width + 0.4, 2.25, 0x4b5e55, 0xd7c39c);
  } else if (spec.storefront === 'door' || spec.storefront === 'bar') {
    const doorW = spec.storefront === 'bar' ? 1.0 : 1.3;
    p.box(0.26, 2.3, doorW + 0.3, side * (faceX - 0.04), 1.25, midZ, 0x342720, 'matte');
    p.box(0.05, 1.72, doorW, side * (faceX - 0.18), 1.06, midZ, 0x201b17, 'matte');
    // 门内的暖光
    p.box(0.03, 1.48, doorW - 0.2, side * (faceX - 0.16), 1.06, midZ, 0xffb961, 'window');
    p.box(0.03, 0.43, doorW - 0.2, side * (faceX - 0.21), 1.83, midZ, 0xffd593, 'window');
    p.box(0.16, 0.13, doorW + 0.2, side * (faceX - 0.22), 2.2, midZ, 0x3d2d25, 'matte');
    // 暖帘
    const norenColors = [0x8f443c, 0x314a4e, 0x8d6b3b];
    for (let i = 0; i < 3; i++) {
      const zz = midZ - doorW / 2 + doorW / 6 + (i * doorW) / 3;
      p.box(0.02, 0.54, doorW / 3 - 0.035, side * (faceX - 0.3), 1.83, zz, norenColors[i], 'cloth');
    }
    p.stick(
      new THREE.Vector3(side * (faceX - 0.24), 2.26, midZ - doorW / 2 - 0.05),
      new THREE.Vector3(side * (faceX - 0.24), 2.26, midZ + doorW / 2 + 0.05),
      0.016,
      0x5b4635
    );
    addWallLamp(p, side, faceX, midZ + doorW / 2 + 0.38, 2.75, glowSpots, 1.1);
    p.box(0.18, 2.34, 0.12, side * (faceX - 0.14), 1.24, z0 - 0.08, 0x3e2f28, 'matte');
    p.box(0.18, 2.34, 0.12, side * (faceX - 0.14), 1.24, z1 + 0.08, 0x3e2f28, 'matte');
  } else {
    // 窄窄的沿街楼梯，通向二楼的台球室 / 出租屋
    p.box(0.35, 2.2, width * 0.8, side * (faceX - 0.05), 1.25, midZ, 0x3e3730, 'matte');
    for (let i = 0; i < 7; i++) {
      p.box(0.6, 0.13, width * 0.92, side * (faceX - 0.25 - i * 0.045), 0.42 + i * 0.23, midZ, 0x857765, 'matte');
    }
    p.box(0.08, 2.15, width * 0.95, side * (faceX - 0.13), 1.22, midZ, 0x5b4d3f, 'matte');
    p.cone(0.2, 0.2, 10, side * (faceX - 0.5), 2.52, midZ, 0x6c4e36, 'matte');
    p.sphere(0.075, side * (faceX - 0.5), 2.42, midZ, 0xffe0a6, 'window');
    glowSpots.push({
      x: side * (faceX - 0.5),
      y: 2.42,
      z: midZ,
      color: 0xffc37c,
      size: 1.3,
      strength: 0.32,
      phase: spec.seed * 1.3
    });
    p.signQuad(
      { u0: 0, v0: 0.87, u1: 1, v1: 1 },
      0.86,
      0.24,
      side * (faceX - 0.18),
      3.0,
      midZ,
      0,
      -side * Math.PI / 2,
      0,
      0xffffff,
      'sign'
    );
  }
}


/** 建筑端头的侧立面：从斜前方看过去，这里往往是最大的一块墙，不能留白 */

/** 屋顶挑高霓虹灯牌：在夜空中补一层竖向的字体轮廓 */
function addRooftopSign(
  p: MarketPainter,
  tex: MarketTextures,
  spec: BuildingSpec,
  key: string,
  z: number,
  w: number,
  h: number,
  glowSpots: GlowSpot[],
  roofOffset = 0.2
): void {
  const faceX = STREET.buildingX;
  const x = spec.side * (faceX + spec.depth * 0.58);
  const baseY = spec.h + roofOffset;
  const centerY = baseY + 0.6 + h / 2;
  // 两根支撑杆
  for (const sx of [-0.32, 0.32]) {
    p.stick(
      new THREE.Vector3(x + sx, baseY, z),
      new THREE.Vector3(x + sx, baseY + 0.65 + h, z + 0.02),
      0.024,
      0x514538
    );
    p.stick(
      new THREE.Vector3(x + sx, baseY, z - 0.42),
      new THREE.Vector3(x + sx, baseY + 0.55, z + 0.02),
      0.015,
      0x514538
    );
  }
  p.box(w + 0.15, h + 0.15, 0.075, x, centerY, z + 0.045, 0x1b2327, 'matte');
  p.signQuad(tex.neonUVs[key], w, h, x, centerY, z + 0.095, 0, 0, 0, 0xffffff, 'neon');
  for (let i = 0; i < 3; i++) {
    p.sphere(0.045, x - w / 2 - 0.08, centerY - h * 0.42 + i * h * 0.38, z + 0.12, 0xffce89, 'window', 6, 4);
    p.sphere(0.045, x + w / 2 + 0.08, centerY - h * 0.42 + i * h * 0.38, z + 0.12, 0xffce89, 'window', 6, 4);
  }
  const colors: Record<string, number> = {
    'neon:bar': 0xff6f9d,
    'neon:tea': 0x7ce6cf,
    'neon:night': 0xffc061,
    'neon:music': 0xd7a8ff,
    'neon:soup': 0xffae5b
  };
  glowSpots.push({
    x,
    y: centerY,
    z: z + 0.45,
    color: colors[key] ?? 0xffc061,
    size: 2.8,
    strength: 0.38,
    phase: spec.seed + 5
  });
}

function addSideFacade(
  p: MarketPainter,
  spec: BuildingSpec,
  tex: MarketTextures,
  faceX: number,
  glowSpots: GlowSpot[]
): void {
  const sides: { z: number; dir: 1 | -1; main: boolean }[] = [
    { z: spec.z1 + 0.025, dir: 1, main: true },
    { z: spec.z0 - 0.025, dir: -1, main: false }
  ];
  for (const end of sides) {
    const z = end.z;
    const visible = end.main || spec.seed % 2 === 0;
    if (!visible) continue;
    const floors = Math.max(1, spec.floors - 1);
    for (let f = 0; f < floors; f++) {
      const y = (spec.h - 1.15) - f * 1.65;
      if (y < 2.1) continue;
      const count = end.main ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const x = spec.side * (faceX + 0.92 + i * 1.48);
        const warm = windowIsLit(spec.seed + 4, f, i + (end.main ? 0 : 3));
        p.box(0.84, 1.0, 0.08, x, y, z - end.dir * 0.02, 0x2c2520, 'matte');
        if (warm) {
          p.box(0.66, 0.8, 0.04, x, y, z + end.dir * 0.002, WINDOW_TINTS[(spec.seed + f + i) % WINDOW_TINTS.length], 'window');
          if (end.main && i === 0) {
            glowSpots.push({
              x,
              y,
              z: z + end.dir * 0.38,
              color: 0xffb977,
              size: 1.7,
              strength: 0.2,
              phase: spec.seed * 0.9 + f
            });
          }
        } else {
          p.box(0.6, 0.74, 0.03, x, y, z, 0x1b2530, 'glossy');
        }
        p.box(0.78, 0.04, 0.1, x, y - 0.48, z + end.dir * 0.024, 0x5f4c39, 'matte');
        p.box(0.05, 0.92, 0.07, x, y, z + end.dir * 0.03, 0x2c2520, 'matte');
        p.box(0.78, 0.04, 0.07, x, y + 0.12, z + end.dir * 0.03, 0x2c2520, 'matte');
      }
    }
    // 落水管、空调与一只侧墙小灯
    const xEdge = spec.side * (faceX + spec.depth - 0.3);
    p.cyl(0.045, 0.05, spec.h - 0.6, 7, xEdge, (spec.h - 0.6) / 2 + 0.2, z - end.dir * 0.06, 0x5c574c, 'matte');
    for (let y = 1.4; y < spec.h - 0.2; y += 1.4) {
      p.torus(0.052, 0.012, 4, 8, xEdge, y, z - end.dir * 0.06, 0x6a6457, 'matte', Math.PI / 2, 0, 0);
    }
    if (end.main) {
      addAC(p, spec.side, faceX - 0.38, spec.z1 + 0.18, 2.9, 0.82);
      p.signQuad(
        tex.signUVs['notice:photos'],
        1.28,
        0.3,
        spec.side * (faceX + 1.6),
        2.32,
        z + 0.03,
        0,
        0,
        0,
        0xffffff,
        'sign'
      );
      p.signQuad(
        tex.neonUVs['neon:night'],
        0.46,
        1.32,
        spec.side * (faceX + 0.71),
        3.28,
        z + 0.06,
        0,
        0,
        0,
        0xffffff,
        'neon'
      );
      glowSpots.push({
        x: spec.side * (faceX + 0.72),
        y: 3.28,
        z: z + 0.35,
        color: 0xffb562,
        size: 1.9,
        strength: 0.22,
        phase: spec.seed + 2.1
      });
      // 小小的侧墙灯泡，照亮坐在窗台上的人
      p.sphere(0.055, spec.side * (faceX + 2.4), 2.55, z + 0.18, 0xffd79a, 'window', 7, 5);
      glowSpots.push({
        x: spec.side * (faceX + 2.4),
        y: 2.55,
        z: z + 0.4,
        color: 0xffbb76,
        size: 0.7,
        strength: 0.18,
        phase: spec.seed
      });
      // 侧墙的一扇小门、布雨棚和一盏门灯：近景里像真的住着人
      const doorX = spec.side * (faceX + 0.7);
      p.box(1.12, 2.1, 0.1, doorX, 1.2, z + 0.02, 0x2b2621, 'matte');
      p.box(0.92, 1.72, 0.05, doorX, 1.1, z + 0.09, 0x171d1d, 'matte');
      p.box(0.72, 1.4, 0.03, doorX, 1.02, z + 0.12, 0xe0a15d, 'window');
      for (let k = 0; k < 3; k++) {
        p.box(0.24, 0.42, 0.035, doorX - 0.24 + k * 0.24, 1.17, z + 0.14, [0x8d443c, 0x334b4d, 0x8a6a3f][k], 'cloth');
      }
      p.stick(new THREE.Vector3(doorX - 0.45, 2.08, z + 0.16), new THREE.Vector3(doorX + 0.45, 2.08, z + 0.16), 0.014, 0x5a4834);
      p.box(1.3, 0.035, 0.68, doorX, 2.2, z + 0.28, 0x4b5b50, 'cloth', -0.2, 0, 0);
      p.cone(0.15, 0.18, 8, doorX, 2.47, z + 0.26, 0x62452e, 'matte');
      p.sphere(0.055, doorX, 2.36, z + 0.26, 0xffd698, 'window', 6, 4);
      glowSpots.push({ x: doorX, y: 2.33, z: z + 0.55, color: 0xffc278, size: 1.05, strength: 0.24, phase: spec.seed + 3.3 });
      p.cyl(0.15, 0.12, 0.26, 10, doorX + 0.5 * spec.side, 0.25, z + 0.34, 0x81553a, 'matte');
      for (let k = 0; k < 3; k++) {
        p.sphere(0.11, doorX + 0.5 * spec.side, 0.4 + k * 0.04, z + 0.34, 0x4b6c4b, 'matte', 6, 4);
      }
      p.box(0.36, 0.26, 0.3, doorX - 0.55 * spec.side, 0.22, z + 0.25, 0xa9865b, 'matte', 0, 0.2, 0);
      // 侧墙上的铁爬梯与排风扇
      const ladderX = spec.side * (faceX + 2.7);
      p.stick(new THREE.Vector3(ladderX - 0.18, 0.2, z + 0.05), new THREE.Vector3(ladderX - 0.18, spec.h - 0.5, z + 0.05), 0.02, 0x4c4b44);
      p.stick(new THREE.Vector3(ladderX + 0.18, 0.2, z + 0.05), new THREE.Vector3(ladderX + 0.18, spec.h - 0.5, z + 0.05), 0.02, 0x4c4b44);
      for (let yy = 0.45; yy < spec.h - 0.6; yy += 0.38) {
        p.box(0.36, 0.025, 0.035, ladderX, yy, z + 0.05, 0x625b50, 'matte');
      }
      p.cyl(0.3, 0.3, 0.07, 18, spec.side * (faceX + 2.1), 3.15, z + 0.04, 0x4f504a, 'glossy', Math.PI / 2, 0, 0);
      for (let k = 0; k < 8; k++) {
        p.box(0.035, 0.43, 0.018, spec.side * (faceX + 2.1) + Math.cos(k / 8 * Math.PI * 2) * 0.13, 3.15, z + 0.08 + Math.sin(k / 8 * Math.PI * 2) * 0.13, 0x2f302d, 'matte', 0, 0, k / 8 * Math.PI);
      }
    }
  }
}

/** 屋顶的“住人感”：小棚屋、露台、鸽子笼、太阳能热水器、串灯 */
function addRoofLife(
  p: MarketPainter,
  spec: BuildingSpec,
  faceX: number,
  glowSpots: GlowSpot[]
): void {
  const midX = spec.side * (faceX + spec.depth / 2);
  const top = spec.h + 0.14;
  const midZ = (spec.z0 + spec.z1) / 2;
  const variant = (spec.seed * 7) % 4;

  // 不同颜色的旧屋顶补丁 / 木露台 / 排水槽
  p.box(spec.depth * 0.55, 0.02, 1.2, midX + spec.side * 0.35, top + 0.012, spec.z0 + 1.25, 0x403b34, 'matte');
  p.box(spec.depth * 0.35, 0.02, 0.9, midX - spec.side * 0.6, top + 0.013, spec.z1 - 1.25, 0x5a5145, 'matte');
  p.box(0.12, 0.05, spec.z1 - spec.z0 - 0.5, spec.side * (faceX + spec.depth - 0.45), top + 0.03, midZ, 0x62584a, 'matte');
  for (let i = 0; i < 5; i++) {
    p.box(0.22, 0.02, 0.55, spec.side * (faceX + 1.1 + i * 0.68), top + 0.024, spec.z1 - 0.7, i % 2 ? 0x6b5e4b : 0x7a6b54, 'matte');
  }

  if (variant === 0) {
    // 小棚屋：铁皮顶、暖窗、门口一盏灯
    const sx = midX - spec.side * 0.35;
    const sz = midZ + 0.7;
    p.box(1.45, 1.05, 1.55, sx, top + 0.52, sz, 0x6d6253, 'matte');
    p.box(1.55, 0.1, 1.65, sx, top + 1.08, sz, 0x3d3b38, 'matte', 0, 0, 0.02);
    p.box(0.44, 0.44, 0.035, sx - spec.side * 0.34, top + 0.53, sz + 0.79, 0xffcf83, 'window');
    p.box(0.2, 0.62, 0.04, sx + spec.side * 0.36, top + 0.32, sz + 0.79, 0x312a23, 'matte');
    p.box(0.32, 0.03, 0.5, sx + spec.side * 0.36, top + 1.0, sz + 0.5, 0x413830, 'matte', 0.4, 0, 0);
    p.sphere(0.055, sx + spec.side * 0.58, top + 0.74, sz + 0.82, 0xffdca0, 'window', 7, 5);
    glowSpots.push({ x: sx - spec.side * 0.34, y: top + 0.53, z: sz + 1.05, color: 0xffc37d, size: 1.3, strength: 0.24, phase: spec.seed });
  } else if (variant === 1) {
    // 屋顶露台：一张小桌、两把椅子、一盆绿植和一圈串灯
    const sx = midX + spec.side * 0.2;
    const sz = midZ - 0.4;
    p.cyl(0.48, 0.44, 0.05, 14, sx, top + 0.5, sz, 0x7a5d3f, 'matte');
    p.cyl(0.07, 0.08, 0.48, 6, sx, top + 0.25, sz, 0x4d4134, 'matte');
    for (let k = 0; k < 2; k++) {
      const zz = sz + (k ? -0.55 : 0.55);
      p.cyl(0.23, 0.2, 0.04, 10, sx, top + 0.38, zz, 0x4f6b67, 'matte');
      p.box(0.5, 0.05, 0.08, sx, top + 0.56, zz + (k ? 0.18 : -0.18), 0x4f6b67, 'matte');
      for (const lx of [-0.14, 0.14]) {
        p.stick(new THREE.Vector3(sx + lx, top + 0.37, zz), new THREE.Vector3(sx + lx, top + 0.13, zz), 0.012, 0x3f3a32);
      }
    }
    for (let k = 0; k < 3; k++) {
      p.sphere(0.12, midX - spec.side * 0.9, top + 0.2 + k * 0.12, spec.z1 - 0.55 + k * 0.08, k % 2 ? 0x50764e : 0x3f6047, 'matte', 6, 4);
    }
    p.stick(new THREE.Vector3(midX - spec.side * 0.95, top + 0.1, spec.z0 + 0.5), new THREE.Vector3(midX - spec.side * 0.95, top + 1.25, spec.z0 + 0.5), 0.014, 0x4d4438);
    p.stick(new THREE.Vector3(midX + spec.side * 0.95, top + 0.1, spec.z0 + 0.8), new THREE.Vector3(midX + spec.side * 0.95, top + 1.2, spec.z0 + 0.8), 0.014, 0x4d4438);
    p.wire(new THREE.Vector3(midX - spec.side * 0.95, top + 1.2, spec.z0 + 0.5), new THREE.Vector3(midX + spec.side * 0.95, top + 1.15, spec.z0 + 0.8), 0.15, 0.007, 0x3e3328);
    for (let k = 0; k < 3; k++) {
      const bx = midX + spec.side * (-0.55 + k * 0.55);
      p.sphere(0.045, bx, top + 1.08 - (k === 1 ? 0.03 : 0), spec.z0 + 0.68, 0xffd28f, 'window', 6, 4);
      glowSpots.push({ x: bx, y: top + 1.08, z: spec.z0 + 0.9, color: 0xffbf76, size: 0.55, strength: 0.14, phase: spec.seed + k });
    }
  } else if (variant === 2) {
    // 鸽笼 / 种植箱：用旧木头钉成，顶上还压着砖
    const sx = midX + spec.side * 0.5;
    const sz = spec.z1 - 1.2;
    p.box(0.9, 0.75, 0.8, sx, top + 0.38, sz, 0x80634a, 'matte');
    for (let k = 0; k < 3; k++) {
      p.box(0.83, 0.025, 0.06, sx, top + 0.24 + k * 0.16, sz + 0.41, 0x9a7a57, 'matte');
    }
    for (let k = 0; k < 2; k++) {
      p.sphere(0.12, sx - 0.2 + k * 0.35, top + 0.86, sz, 0x53685b, 'matte', 6, 4);
    }
    p.box(0.22, 0.05, 0.3, sx, top + 0.89, sz, 0x4d4339, 'matte');
    p.box(1.5, 0.3, 0.45, midX - spec.side * 0.5, top + 0.2, spec.z0 + 0.8, 0x6a513c, 'matte');
    for (let k = 0; k < 4; k++) {
      p.sphere(0.16, midX - spec.side * 0.9 + k * 0.28, top + 0.4, spec.z0 + 0.8, k % 2 ? 0x4f724f : 0x3d5e45, 'matte', 6, 4);
    }
  } else {
    // 太阳能热水器：斜面板与一只旧水箱
    const cx = midX - spec.side * 0.4;
    p.box(1.8, 0.08, 1.0, cx, top + 0.14, midZ + 0.2, 0x4a4b49, 'matte', 0.38, spec.side * 0.08, 0);
    for (let k = 0; k < 4; k++) {
      p.box(0.34, 0.035, 0.88, cx - 0.62 + k * 0.4, top + 0.22, midZ + 0.2, 0x253e46, 'glossy', 0.38, spec.side * 0.08, 0);
    }
    p.cyl(0.35, 0.35, 1.2, 12, cx + spec.side * 0.9, top + 0.42, midZ, 0x7f8078, 'matte', 0, 0, Math.PI / 2);
    p.stick(new THREE.Vector3(cx + spec.side * 0.9, top + 0.4, midZ - 0.55), new THREE.Vector3(cx + spec.side * 0.9, top + 0.4, midZ + 0.55), 0.02, 0x54534c);
  }

  // 沿街屋顶的串灯，每栋楼留下一小串暖色
  const zEdge = spec.z1 - 0.35;
  const x0 = spec.side * (faceX + 0.5);
  const x1 = spec.side * (faceX + spec.depth - 0.55);
  p.stick(new THREE.Vector3(x0, top + 0.35, zEdge), new THREE.Vector3(x0, top + 1.15, zEdge), 0.012, 0x4c4032);
  p.stick(new THREE.Vector3(x1, top + 0.35, zEdge), new THREE.Vector3(x1, top + 1.1, zEdge), 0.012, 0x4c4032);
  p.wire(new THREE.Vector3(x0, top + 1.12, zEdge), new THREE.Vector3(x1, top + 1.08, zEdge), 0.14, 0.006, 0x3b3127);
  for (let k = 0; k < 4; k++) {
    const t = (k + 0.5) / 4;
    const x = x0 + (x1 - x0) * t;
    const y = top + 1.1 - Math.sin(t * Math.PI) * 0.14;
    p.sphere(0.038, x, y - 0.07, zEdge, 0xffd18a, 'window', 6, 4);
    glowSpots.push({ x, y, z: zEdge + 0.2, color: 0xffbd76, size: 0.44, strength: 0.12, phase: spec.seed * 1.4 + k });
  }
}

function addRoofClutter(
  p: MarketPainter,
  spec: BuildingSpec,
  faceX: number,
  glowSpots: GlowSpot[]
): void {
  const midX = spec.side * (faceX + spec.depth / 2);
  const top = spec.h + 0.15;
  const midZ = (spec.z0 + spec.z1) / 2;
  p.box(spec.depth + 0.2, 0.12, spec.z1 - spec.z0 + 0.1, midX, spec.h + 0.09, midZ, 0x4b4740, 'matte');
  // 女儿墙
  p.box(0.14, 0.5, spec.z1 - spec.z0 + 0.1, spec.side * (faceX - 0.03), spec.h + 0.27, midZ, spec.trim, 'matte');
  p.box(spec.depth, 0.3, 0.12, midX, spec.h + 0.2, spec.z0 + 0.02, spec.trim, 'matte');
  p.box(spec.depth, 0.3, 0.12, midX, spec.h + 0.2, spec.z1 - 0.02, spec.trim, 'matte');

  if (spec.roofTank) {
    addTank(p, midX + spec.side * 0.2, top, midZ + 0.15, 0.48, 0x9da09a);
    p.cyl(0.035, 0.035, 2.3, 6, spec.side * (faceX - 0.25), spec.h - 1.15, midZ + 0.7, 0x6b5c4a, 'matte');
  }

  p.rounded(0.38, 0.4, 0.8, 0.04, midX + spec.side * 0.45, top + 0.2, midZ - 1.05, 0xa6a59c, 'matte', 0, 0, 0, 1);
  p.cyl(0.18, 0.18, 0.03, 14, midX + spec.side * 0.45 - spec.side * 0.2, top + 0.2, midZ - 1.05, 0x555653, 'glossy', 0, 0, Math.PI / 2);

  // 长在屋顶的小绿植、旧木箱与烟道
  p.box(0.5, 0.32, 0.42, midX - spec.side * 0.2, top + 0.17, midZ + 1.38, 0x6a513c, 'matte');
  for (let k = 0; k < 4; k++) {
    p.sphere(0.18 + (k % 2) * 0.04, midX - spec.side * 0.2 + (k % 2) * 0.18, top + 0.4, midZ + 1.38 - 0.06 + k * 0.05, k % 2 ? 0x4c7052 : 0x3e5e47, 'matte', 7, 5);
  }
  p.cyl(0.07, 0.08, 0.9, 8, midX + spec.side * 0.65, top + 0.5, midZ + 1.58, 0x69655c, 'matte');

  if (spec.antenna) {
    addAntenna(p, midX - spec.side * 0.55, top + 0.1, midZ - 0.9, 1.55, spec.seed);
  }

  // 屋顶一截晾衣线，给楼上住的人一点生活感
  if (spec.seed % 3 === 1) {
    const a = new THREE.Vector3(midX - spec.side * 0.6, top + 1.2, midZ - 0.35);
    const b = new THREE.Vector3(midX + spec.side * 0.2, top + 1.25, midZ + 1.2);
    p.wire(a, b, 0.1, 0.007, 0x3b332d);
    p.box(0.04, 0.42, 0.28, midX - spec.side * 0.25, top + 1.02, midZ + 0.3, 0xbba99a, 'cloth');
    p.box(0.04, 0.32, 0.24, midX, top + 1.08, midZ + 0.7, 0x6d8c8b, 'cloth');
  }
}

function addBuilding(
  p: MarketPainter,
  spec: BuildingSpec,
  tex: MarketTextures,
  glowSpots: GlowSpot[]
): void {
  const faceX = STREET.buildingX;
  const zMid = (spec.z0 + spec.z1) / 2;
  const zLen = spec.z1 - spec.z0;
  const centerX = spec.side * (faceX + spec.depth / 2);

  // 主体，略微退后一点的墙基
  p.box(spec.depth, spec.h, zLen, centerX, spec.h / 2 + 0.1, zMid, spec.wall, 'matte');
  p.box(spec.depth + 0.08, 0.55, zLen + 0.04, centerX, 0.34, zMid, spec.trim, 'matte');
  p.box(spec.depth + 0.03, 0.14, zLen + 0.03, centerX, spec.h - 0.06, zMid, spec.trim, 'matte');
  // 面街墙脚的旧瓷砖带
  p.box(0.08, 0.55, zLen - 0.12, spec.side * (faceX - 0.03), 0.75, zMid, 0x8b7860, 'matte');
  for (let z = spec.z0 + 0.2; z < spec.z1 - 0.1; z += 0.52) {
    p.box(0.03, 0.25, 0.03, spec.side * (faceX - 0.09), 0.93, z, 0x4d3d31, 'matte');
  }

  const floors = Math.max(2, spec.floors);
  const floorH = (spec.h - 2.6) / Math.max(1, floors - 1);
  for (let f = 0; f < floors - 1; f++) {
    const yBase = 2.6 + f * floorH + 0.86;
    // 外挑的小阳台或窗下窄台
    if (spec.balcony && f === 0) {
      addBalcony(p, spec.side, faceX, zMid + (spec.seed % 2 ? -0.4 : 0.25), zLen * 0.58, yBase - 0.86, spec.seed);
    }
    const count = zLen > 4.3 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const z = zMid - zLen * 0.33 + (i / Math.max(1, count - 1)) * zLen * 0.66;
      addWindow(p, spec.side, faceX, z, yBase, 0.76, 1.06, spec.seed, i, f, glowSpots);
    }
  }

  // 一层
  addStorefront(p, spec.side, faceX, spec, glowSpots);
  addAC(p, spec.side, faceX, spec.z1 - 0.7, 3.15, 0.9 + (spec.seed % 2) * 0.12);
  if (spec.seed % 2 === 0) addAC(p, spec.side, faceX, spec.z0 + 0.9, 4.25, 0.82);

  // 二层外挂空调与落水管
  p.cyl(0.045, 0.05, spec.h - 0.8, 8, spec.side * (faceX - 0.12), spec.h / 2, spec.z0 + 0.19, 0x4d4a44, 'matte');
  for (let y = 0.8; y < spec.h - 0.3; y += 1.1) {
    p.torus(0.055, 0.013, 4, 10, spec.side * (faceX - 0.12), y, spec.z0 + 0.19, 0x5c574e, 'matte', Math.PI / 2, 0, 0);
  }

  addSideFacade(p, spec, tex, faceX, glowSpots);
  addRoofClutter(p, spec, faceX, glowSpots);
  addRoofLife(p, spec, faceX, glowSpots);
  if (spec.seed === 1) addRooftopSign(p, tex, spec, 'neon:bar', spec.z0 + 1.1, 0.58, 1.55, glowSpots);
  if (spec.seed === 7) addRooftopSign(p, tex, spec, 'neon:tea', spec.z1 - 1.0, 0.58, 1.55, glowSpots);
  if (spec.seed === 9) addRooftopSign(p, tex, spec, 'neon:night', spec.z0 + 1.0, 0.52, 1.35, glowSpots);

  // 面街招牌 / 墙面霓虹
  if (spec.neon) {
    const key = `neon:${spec.neon}`;
    const rect = tex.neonUVs[key];
    if (rect) {
      if (spec.neon === 'soup') {
        p.signQuad(
          rect,
          1.5,
          0.9,
          spec.side * (faceX - 0.09),
          3.22,
          zMid + zLen * 0.23,
          0,
          -spec.side * Math.PI / 2,
          0,
          0xffffff,
          'neon'
        );
        glowSpots.push({
          x: spec.side * (faceX - 0.34),
          y: 3.22,
          z: zMid + zLen * 0.23,
          color: 0xffae5b,
          size: 2.4,
          strength: 0.3,
          phase: spec.seed * 0.8
        });
      } else {
        // 垂直挑出的灯牌，转角处更醒目
        const z = spec.z0 + 0.45;
        const h = spec.neon === 'music' ? 1.2 : 1.75;
        const w = spec.neon === 'music' ? 0.82 : 0.52;
        p.box(0.06, h + 0.16, w + 0.16, spec.side * (faceX - 0.53), 3.72, z, 0x1a2023, 'matte');
        p.signQuad(
          rect,
          w,
          h,
          spec.side * (faceX - 0.57),
          3.72,
          z,
          0,
          0,
          0,
          0xffffff,
          'neon'
        );
        p.stick(
          new THREE.Vector3(spec.side * (faceX - 0.08), 4.5, z),
          new THREE.Vector3(spec.side * (faceX - 0.53), 4.5, z),
          0.022,
          0x393531
        );
        const colors: Record<string, number> = {
          bar: 0xff6f9d,
          tea: 0x7ce6cf,
          night: 0xffc061,
          music: 0xd7a8ff,
          hotel: 0x8db9ff
        };
        glowSpots.push({
          x: spec.side * (faceX - 0.6),
          y: 3.72,
          z,
          color: colors[spec.neon] ?? 0xffc061,
          size: 2.1,
          strength: 0.4,
          phase: spec.seed * 1.7
        });
      }
    }
  }

  // 二楼窗口外的一盏小壁灯，负责把墙面洗出一点暖色
  if (spec.seed % 2 === 0) {
    addWallLamp(p, spec.side, faceX, spec.z1 - 0.35, 3.7, glowSpots, 0.75);
  }

  // 墙面上的小告示 / 电表箱
  p.signQuad(
    tex.signUVs['notice:open'],
    0.72,
    0.2,
    spec.side * (faceX - 0.09),
    1.82,
    spec.z0 + 0.7,
    0,
    -spec.side * Math.PI / 2,
    0,
    0xffffff,
    'sign'
  );
  p.box(0.12, 0.34, 0.26, spec.side * (faceX - 0.1), 2.1, spec.z1 - 0.4, 0x7f7c71, 'matte');
  p.box(0.02, 0.12, 0.16, spec.side * (faceX - 0.18), 2.12, spec.z1 - 0.4, 0x332e29, 'matte');
}

/** 街尾的矮楼与门洞，让街道有收束，而不是被底座硬生生切断 */
function buildEndGate(
  p: MarketPainter,
  tex: MarketTextures,
  glowSpots: GlowSpot[]
): void {
  const zFace = -9.78;
  const zBack = -10.95;
  const zMid = (zFace + zBack) / 2;
  const depth = zFace - zBack;
  const wall = 0x4e5b5a;
  const trim = 0x303b3b;
  // 两侧墙
  for (const side of [-1, 1] as const) {
    const x0 = side === -1 ? -6.1 : 1.75;
    const x1 = side === -1 ? -1.75 : 6.1;
    const w = x1 - x0;
    p.box(w, 4.9, depth, (x0 + x1) / 2, 2.45, zMid, wall, 'matte');
    p.box(w + 0.08, 0.52, depth + 0.06, (x0 + x1) / 2, 0.34, zMid, trim, 'matte');
    p.box(w + 0.05, 0.18, depth + 0.05, (x0 + x1) / 2, 4.86, zMid, trim, 'matte');
    // 面街的楼上小窗，正对着街心
    const count = 2;
    for (let i = 0; i < count; i++) {
      const x = x0 + (i + 0.5) * (w / count);
      const y = 3.35;
      p.box(w / count - 0.36, 1.04, 0.1, x, y, zFace + 0.04, 0x2b2420, 'matte');
      p.box(w / count - 0.55, 0.82, 0.05, x, y, zFace + 0.1, i === 0 ? 0xffd390 : 0xffe5b7, 'window');
      p.box(w / count - 0.42, 0.04, 0.11, x, y - 0.52, zFace + 0.05, 0x5c4634, 'matte');
      p.box(0.04, 0.9, 0.07, x, y, zFace + 0.12, 0x2b2420, 'matte');
      if (i === 0) {
        glowSpots.push({ x, y, z: zFace + 0.35, color: 0xffbf7c, size: 1.5, strength: 0.2, phase: side * 1.2 + i });
      }
    }
  }
  // 上面重写一段，避免把横墙误当侧墙：在 z 面上补窗
  const lit = [0xffcf8d, 0xffe4b0];
  for (let i = 0; i < 4; i++) {
    const x = i < 2 ? -4.05 + i * 1.65 : 2.35 + (i - 2) * 1.4;
    const y = 3.35;
    p.box(0.92, 1.04, 0.1, x, y, zFace + 0.04, 0x2b2420, 'matte');
    p.box(0.74, 0.82, 0.05, x, y, zFace + 0.1, lit[i % 2], 'window');
    p.box(0.86, 0.04, 0.11, x, y - 0.52, zFace + 0.05, 0x5c4634, 'matte');
    p.box(0.04, 0.9, 0.07, x, y, zFace + 0.12, 0x2b2420, 'matte');
    if (i % 2 === 0) {
      glowSpots.push({ x, y, z: zFace + 0.45, color: 0xffbf7c, size: 1.7, strength: 0.22, phase: i * 1.7 });
    }
  }

  // 门洞与横梁
  p.box(3.5, 0.65, depth + 0.04, 0, 3.62, zMid, trim, 'matte');
  p.box(0.4, 3.2, 0.45, -1.7, 1.72, zFace + 0.03, 0x5f4d3b, 'matte');
  p.box(0.4, 3.2, 0.45, 1.7, 1.72, zFace + 0.03, 0x5f4d3b, 'matte');
  p.box(3.2, 0.15, 0.42, 0, 3.1, zFace + 0.03, 0x5f4d3b, 'matte');
  p.box(2.95, 2.9, 0.1, 0, 1.5, zBack + 0.12, 0x10171a, 'matte');
  // 门洞里不是一块死黑：暖光、地砖和一层竹帘，把街道引向深处
  p.box(2.55, 2.42, 0.03, 0, 1.45, zBack + 0.24, 0x9b6138, 'window');
  p.box(1.0, 1.9, 0.05, -0.45, 1.02, zBack + 0.3, 0x35241b, 'matte');
  p.box(0.85, 1.5, 0.03, -0.45, 0.9, zBack + 0.34, 0xe0a15d, 'window');
  p.box(2.7, 0.16, 0.3, 0, 2.66, zFace + 0.03, 0x2b2119, 'matte');
  for (let i = 0; i < 5; i++) {
    p.box(0.035, 1.9, 0.04, -1.18 + i * 0.55, 1.0, zBack + 0.33, 0x4d3729, 'matte');
  }
  // 远处墙面的旧告示和管线，让入口侧墙不再空成一块色块
  for (const side of [-1, 1] as const) {
    const wallX = side * 4.2;
    p.signQuad(tex.signUVs['notice:photos'], 1.25, 0.31, wallX, 2.36, zFace + 0.04, 0, 0, 0, 0xffffff, 'sign');
    p.signQuad(tex.signUVs['notice:open'], 0.7, 0.18, wallX + side * 0.95, 2.3, zFace + 0.04, 0, 0, 0, 0xffffff, 'sign');
    p.cyl(0.035, 0.045, 3.1, 6, side * 5.1, 2.0, zFace + 0.08, 0x4b4640, 'matte');
    p.box(0.38, 0.55, 0.28, wallX - side * 0.4, 1.3, zFace + 0.22, 0x6d6d64, 'matte');
    p.cyl(0.14, 0.14, 0.02, 12, wallX - side * 0.4 - side * 0.2, 1.3, zFace + 0.25, 0x3a3c38, 'glossy', 0, 0, Math.PI / 2);
  }
  for (let i = 0; i < 5; i++) {
    p.box(0.49, 0.84, 0.03, -1.08 + i * 0.54, 2.26, zFace + 0.06, [0x7b3a33, 0x334a48, 0x8b693d, 0x7b3a33, 0x334a48][i], 'cloth');
  }
  p.stick(new THREE.Vector3(-1.36, 2.72, zFace + 0.08), new THREE.Vector3(1.36, 2.72, zFace + 0.08), 0.025, 0x4c3927);
  // 门洞两侧的小灯笼与远处一只凳子
  for (const sx of [-1.28, 1.28]) {
    p.stick(new THREE.Vector3(sx, 2.4, zFace + 0.1), new THREE.Vector3(sx, 2.0, zFace + 0.1), 0.009, 0x4d3120);
    p.sphere(0.16, sx, 1.84, zFace + 0.1, 0xffc274, 'window', 10, 7);
    p.torus(0.13, 0.012, 4, 10, sx, 1.76, zFace + 0.1, 0x9b4f33, 'matte', Math.PI / 2, 0, 0);
    glowSpots.push({ x: sx, y: 1.84, z: zFace + 0.38, color: 0xffb96d, size: 1.3, strength: 0.28, phase: sx });
  }
  p.box(0.46, 0.05, 0.36, 0.72, 0.62, zBack + 0.6, 0x7d5b3e, 'matte');
  p.stick(new THREE.Vector3(0.55, 0.14, zBack + 0.6), new THREE.Vector3(0.55, 0.6, zBack + 0.6), 0.02, 0x4e3d2d);
  p.stick(new THREE.Vector3(0.9, 0.14, zBack + 0.6), new THREE.Vector3(0.9, 0.6, zBack + 0.6), 0.02, 0x4e3d2d);
  // 深处的一点货箱与暗影
  p.box(0.5, 0.35, 0.4, -1.05, 0.35, zBack + 0.6, 0x4b382a, 'matte');
  p.box(0.42, 0.3, 0.34, -0.9, 0.68, zBack + 0.58, 0x584634, 'matte', 0, 0.2, 0);

  // 门头横匾，朝街
  p.box(3.85, 0.78, 0.1, 0, 4.1, zFace + 0.09, 0x221c18, 'matte');
  p.signQuad(tex.signUVs['notice:market'], 3.55, 0.55, 0, 4.1, zFace + 0.16, 0, 0, 0, 0xffffff, 'sign');
  for (let i = 0; i < 8; i++) {
    p.sphere(0.045, -1.58 + i * 0.45, 3.72, zFace + 0.21, 0xffd18c, 'window', 6, 5);
    if (i % 2 === 0) {
      glowSpots.push({ x: -1.58 + i * 0.45, y: 3.72, z: zFace + 0.28, color: 0xffbd74, size: 0.55, strength: 0.2, phase: i });
    }
  }
  // 屋顶水箱与天线
  addTank(p, -3.7, 4.98, zMid, 0.4, 0x969b95);
  addAntenna(p, 3.9, 4.98, zMid, 1.3, 3);
  p.box(4.1, 0.14, 1.0, 0, 4.95, zMid, 0x3f4541, 'matte');
}

export interface BuildingsResult {
  glows: GlowSpot[];
}

export function buildBuildings(
  p: MarketPainter,
  mats: MarketMaterials,
  tex: MarketTextures
): BuildingsResult {
  const glows: GlowSpot[] = [];
  for (const spec of [...LEFT, ...RIGHT]) {
    addBuilding(p, spec, tex, glows);
  }
  buildEndGate(p, tex, glows);
  return { glows };
}

/** 主光源照在建筑物上的位置参考，供主场景的补光使用 */
export const BUILDING_LIGHT_SPOTS = [
  { x: -4.9, y: 3.1, z: -4.2, color: 0xffb778, intensity: 3.2 },
  { x: 4.9, y: 3.4, z: 2.3, color: 0xffbd80, intensity: 3.2 },
  { x: 0, y: 3.7, z: -9.1, color: 0xffb974, intensity: 2.4 }
];
