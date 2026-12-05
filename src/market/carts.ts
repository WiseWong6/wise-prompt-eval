import * as THREE from 'three';
import {
  CARTS,
  CartSpec,
  GlowSpot,
  SteamEmitter,
  STREET
} from './config';
import { MarketPainter } from './geometry';
import { MarketMaterials } from './materials';
import { MarketTextures, UVRect } from './textures';

export interface SwayItem {
  mesh: THREE.Object3D;
  baseRot: THREE.Vector3;
  ampX: number;
  ampZ: number;
  phase: number;
  speed: number;
}

export interface CartAnchor {
  id: string;
  name: string;
  no: number;
  signature: string;
  x: number;
  z: number;
  side: -1 | 1;
}

export interface CartLight {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
  phase: number;
}

export interface CartsResult {
  group: THREE.Group;
  sway: SwayItem[];
  glows: GlowSpot[];
  emitters: SteamEmitter[];
  anchors: CartAnchor[];
  lights: CartLight[];
}

const SIDEWALK_Y = 0.13;
const COUNTER_Y = 1.135;

function signMesh(
  rect: UVRect,
  w: number,
  h: number,
  material: THREE.Material,
  hang = false
): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const su = rect.u1 - rect.u0;
  const sv = rect.v1 - rect.v0;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, rect.u0 + uv.getX(i) * su, rect.v0 + uv.getY(i) * sv);
  }
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (hang) g.translate(0, -h / 2, 0);
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = false;
  return mesh;
}

function clothMesh(w: number, h: number, topColor: number, bottomColor: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h, 2, 6);
  const count = g.attributes.position.count;
  const pos = g.attributes.position;
  const colors = new Float32Array(count * 3);
  const a = new THREE.Color(topColor);
  const b = new THREE.Color(bottomColor);
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i) + h / 2;
    const c = a.clone().lerp(b, 1 - y / h);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    // 边缘轻轻飘起来，静止时也有布的感觉
    pos.setZ(i, Math.sin((pos.getX(i) / w + 0.5) * Math.PI) * 0.02 + y * 0.006);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.translate(0, -h / 2, 0);
  const mesh = new THREE.Mesh(g, clothMaterialRef);
  mesh.castShadow = false;
  return mesh;
}

let clothMaterialRef: THREE.Material;

function addBottle(
  p: MarketPainter,
  x: number,
  y: number,
  z: number,
  color: number,
  h = 0.3,
  cap = 0x3e3329,
  r = 0.045
): void {
  p.cyl(r * 0.86, r, h * 0.72, 10, x, y + h * 0.36, z, color, 'glossy');
  p.cyl(r * 0.42, r * 0.62, h * 0.22, 8, x, y + h * 0.82, z, color, 'glossy');
  p.cyl(r * 0.43, r * 0.43, h * 0.08, 8, x, y + h * 0.96, z, cap, 'glossy');
}

function addBowl(
  p: MarketPainter,
  x: number,
  y: number,
  z: number,
  r: number,
  color: number,
  food?: number
): void {
  p.cyl(r, r * 0.67, 0.105, 14, x, y + 0.05, z, color, 'glossy');
  p.cyl(r * 0.82, r * 0.82, 0.014, 14, x, y + 0.1, z, food ?? color, 'matte');
  if (food !== undefined) {
    p.sphere(r * 0.4, x, y + 0.12, z, food, 'matte', 8, 5);
  }
}

function addBottleCrate(
  p: MarketPainter,
  x: number,
  y: number,
  z: number,
  color: number,
  count = 3,
  along: 'x' | 'z' = 'x'
): void {
  p.box(0.38, 0.1, 0.26, x, y + 0.05, z, 0x9b754c, 'matte');
  for (let i = 0; i < count; i++) {
    const ox = along === 'x' ? (i - (count - 1) / 2) * 0.12 : 0;
    const oz = along === 'z' ? (i - (count - 1) / 2) * 0.12 : 0;
    addBottle(p, x + ox, y + 0.1, z + oz, color, 0.25, 0x6d3a2a, 0.036);
  }
}

function addCupStack(p: MarketPainter, x: number, y: number, z: number, color = 0xe9e2ce): void {
  for (let i = 0; i < 4; i++) {
    p.cyl(0.04 + i * 0.003, 0.033 + i * 0.003, 0.055, 10, x, y + 0.03 + i * 0.016, z, color, 'glossy');
  }
}

function addSkewer(
  p: MarketPainter,
  x: number,
  y: number,
  z: number,
  color: number,
  lean = 0,
  dir = 1
): void {
  const a = new THREE.Vector3(x, y, z);
  const b = new THREE.Vector3(x + lean, y + 0.34, z + dir * 0.05);
  p.stick(a, b, 0.009, 0xd9b477, 'matte', 4);
  for (let i = 0; i < 3; i++) {
    const t = 0.35 + i * 0.2;
    p.box(
      0.075,
      0.075,
      0.06,
      x + lean * t,
      y + 0.34 * t,
      z + dir * 0.05 * t,
      color,
      'matte',
      0.2,
      0,
      0.3
    );
  }
}

function addSteam(
  out: SteamEmitter[],
  local: { x: number; y: number; z: number },
  matrix: THREE.Matrix4,
  kind: SteamEmitter['kind'],
  seed: number
): void {
  const v = new THREE.Vector3(local.x, local.y, local.z).applyMatrix4(matrix);
  out.push({
    x: v.x,
    y: v.y,
    z: v.z,
    radius: kind === 'smoke' ? 0.24 : 0.16,
    rate: kind === 'smoke' ? 3.2 : kind === 'oil' ? 9.0 : 4.4,
    color: kind === 'oil' ? 0xffb257 : 0xf0e6d6,
    size: kind === 'smoke' ? 0.34 : kind === 'oil' ? 0.065 : 0.22,
    rise: kind === 'oil' ? 0.6 : 0.6,
    drift: 0.22 + (seed % 3) * 0.05,
    kind
  });
}

function addCommon(p: MarketPainter, spec: CartSpec, tex: MarketTextures, index: number): void {
  const c = spec.awning;
  const bodyDark = spec.bodyDark;
  const cream = 0xeed9b4;

  // 车身木条和彩绘下裙
  p.rounded(2.38, 0.69, 0.96, 0.06, 0, 0.64, 0, spec.body, 'matte', 0, 0, 0, 2);
  p.box(2.42, 0.12, 1.0, 0, 0.93, 0, bodyDark, 'matte');
  for (let i = 0; i < 9; i++) {
    p.box(0.018, 0.61, 0.025, -1.12 + i * 0.28, 0.62, 0.483, i % 2 ? 0x4a3327 : 0x5d4030, 'matte');
  }
  p.box(2.16, 0.35, 0.035, 0, 0.54, 0.49, c, 'matte');
  p.box(2.2, 0.055, 0.05, 0, 0.37, 0.5, bodyDark, 'matte');

  // 台面：实木厚板，前面留一点圆润的沿口
  p.rounded(2.55, 0.095, 1.28, 0.03, 0, 1.08, 0.07, 0xc39a65, 'matte', 0, 0, 0, 2);
  p.box(2.58, 0.035, 1.31, 0, 1.02, 0.07, bodyDark, 'matte');
  for (let i = 0; i < 12; i++) {
    p.box(0.015, 0.007, 1.24, -1.18 + i * 0.215, 1.13, 0.07, i % 2 ? 0xb88d5c : 0xcda372, 'matte');
  }

  // 抽屉与铜把手
  for (const x of [-0.78, 0.02, 0.82]) {
    p.box(0.63, 0.25, 0.035, x, 0.77, 0.5, 0x3a2a21, 'matte');
    p.box(0.52, 0.18, 0.012, x, 0.78, 0.522, spec.body, 'matte');
    p.cyl(0.025, 0.025, 0.04, 8, x, 0.72, 0.54, 0xc6a368, 'glossy', Math.PI / 2, 0, 0);
  }

  // 四只轮子 / 小脚轮：两只大木轮朝街，两只隐藏的小脚轮
  for (const wx of [-0.88, 0.88]) {
    p.torus(0.305, 0.062, 8, 18, wx, 0.33, 0.6, 0x3a2d24, 'matte');
    p.torus(0.22, 0.027, 6, 14, wx, 0.33, 0.605, 0x805a37, 'glossy');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      p.stick(
        new THREE.Vector3(wx, 0.33, 0.615),
        new THREE.Vector3(wx + Math.cos(a) * 0.22, 0.33 + Math.sin(a) * 0.22, 0.615),
        0.014,
        0x8b6641
      );
    }
    p.cyl(0.055, 0.055, 0.13, 10, wx, 0.33, 0.615, 0xb38955, 'glossy', Math.PI / 2, 0, 0);
    p.torus(0.09, 0.018, 4, 10, wx, 0.1, -0.38, 0x4d4036, 'matte', 0, 0, Math.PI / 2);
  }

  // 车尾推把
  p.stick(new THREE.Vector3(-1.23, 0.69, -0.38), new THREE.Vector3(-1.43, 1.02, -0.38), 0.028, 0x6d4c31);
  p.stick(new THREE.Vector3(-1.43, 1.02, -0.38), new THREE.Vector3(-1.43, 1.02, 0.18), 0.032, 0x91673e);
  p.cyl(0.04, 0.04, 0.33, 10, -1.43, 1.02, -0.04, bodyDark, 'glossy', Math.PI / 2, 0, 0);

  // 雨棚的四根立柱 / 横杆：前柱细，后柱粗，不挡台面
  for (const sx of [-1.23, 1.23]) {
    p.stick(new THREE.Vector3(sx, 1.14, 0.5), new THREE.Vector3(sx, 2.42, 0.5), 0.027, 0x5a3c26);
    p.stick(new THREE.Vector3(sx, 1.14, -0.48), new THREE.Vector3(sx, 2.42, -0.48), 0.035, 0x4d3322);
    p.stick(new THREE.Vector3(sx, 2.4, 0.48), new THREE.Vector3(sx, 2.34, -0.44), 0.025, 0x5a3c26);
  }
  p.stick(new THREE.Vector3(-1.24, 2.38, 0.5), new THREE.Vector3(1.24, 2.38, 0.5), 0.022, 0x5a3c26);
  p.stick(new THREE.Vector3(-1.24, 1.62, -0.48), new THREE.Vector3(1.24, 1.62, -0.48), 0.018, 0x5a3c26);

  // 半幅低雨棚：只遮住后半段，前半台面直接敞开，俯看得到食物
  const stripes = 8;
  const canopyW = 2.5;
  const canopyDepth = 0.78;
  for (let i = 0; i < stripes; i++) {
    const x0 = -canopyW / 2 + (i / stripes) * canopyW;
    const sw = canopyW / stripes + 0.012;
    p.box(
      sw,
      0.025,
      canopyDepth,
      x0 + sw / 2,
      2.42 - i * 0.002,
      -0.16,
      i % 2 === 0 ? c : spec.awningAlt,
      'cloth',
      -0.08,
      0,
      0
    );
  }
  // 前缘波浪垂布
  for (let i = 0; i < 10; i++) {
    const x = -1.24 + 0.12 + i * 0.245;
    p.box(0.16, 0.13 + (i % 2) * 0.03, 0.025, x, 2.28, 0.22, c, 'cloth', 0.08, 0, 0.02);
  }

  // 棚下灯泡串
  for (let i = 0; i < 5; i++) {
    const x = -1.0 + i * 0.5;
    p.sphere(0.044, x, 2.24 - (i % 2) * 0.03, 0.35, 0xffd394, 'window', 7, 5);
  }

  // 招牌：小灯箱，不挡台面
  p.box(1.74, 0.51, 0.1, 0, 2.72, -0.4, 0x36261b, 'matte');
  p.box(1.62, 0.4, 0.045, 0, 2.72, -0.34, 0x3e2b1f, 'matte');
  p.signQuad(
    tex.signUVs[`sign:${spec.id}`],
    1.53,
    0.37,
    0,
    2.72,
    -0.31,
    0,
    0,
    0,
    0xffffff,
    'sign'
  );
  // 招牌小珠灯
  for (let i = 0; i < 4; i++) {
    p.sphere(0.026, -0.68 + i * 0.45, 2.5, -0.29, 0xffefc4, 'window', 5, 4);
  }

  // 挂在车前的布旗
  p.stick(new THREE.Vector3(-1.27, 2.15, 0.24), new THREE.Vector3(-1.27, 1.69, 0.24), 0.012, 0x5a3a24);
  // 车头挂着的小纸灯笼
  for (const sx of [-1.3, 1.3]) {
    p.stick(new THREE.Vector3(sx, 2.25, 0.49), new THREE.Vector3(sx, 1.92, 0.49), 0.008, 0x4d3120);
    p.sphere(0.135, sx, 1.8, 0.49, spec.lantern, 'window', 10, 7);
    p.torus(0.12, 0.012, 4, 10, sx, 1.74, 0.49, 0x9d5133, 'matte', Math.PI / 2, 0, 0);
    p.torus(0.12, 0.012, 4, 10, sx, 1.87, 0.49, 0x9d5133, 'matte', Math.PI / 2, 0, 0);
    p.box(0.1, 0.025, 0.1, sx, 1.94, 0.49, 0x5a3723, 'matte');
    p.box(0.07, 0.08, 0.07, sx, 1.66, 0.49, 0x4d2d1e, 'matte');
  }

  // 挂在车边的塑料袋和抹布
  p.torus(0.055, 0.012, 4, 10, -1.18, 0.98, 0.55, 0xd4cec1, 'matte', 1.2, 0.3, 0);
  p.rounded(0.16, 0.29, 0.09, 0.035, -1.2, 0.79, 0.55, 0xdbe0d8, 'glossy', 0.12, 0, 0.05, 1);
  p.box(0.13, 0.08, 0.05, -1.2, 0.68, 0.55, 0xc4cdc6, 'matte');
  p.box(0.24, 0.3, 0.025, 0.93, 0.9, 0.65, 0xc9b394, 'cloth', 0, 0, -0.18);
  p.box(0.23, 0.055, 0.027, 0.96, 0.74, 0.66, 0xb5a083, 'cloth');

  // 车下的杂物：木箱、桶、气罐
  p.box(0.45, 0.3, 0.37, -1.05, 0.16, -0.24, 0x8b673d, 'matte');
  p.box(0.38, 0.26, 0.32, -0.58, 0.14, -0.28, 0x77552f, 'matte');
  p.cyl(0.15, 0.13, 0.3, 12, 0.95, 0.26, -0.22, 0xb0a99a, 'glossy');
  p.cyl(0.085, 0.08, 0.45, 12, 1.11, 0.35, -0.35, 0x6e766e, 'matte');
  p.torus(0.068, 0.015, 4, 10, 1.11, 0.58, -0.35, 0x313733, 'matte', Math.PI / 2, 0, 0);

  // 台上：木砧板、碗、调料瓶、纸袋，每台餐车都有一点生活的凌乱
  p.rounded(0.43, 0.035, 0.31, 0.015, 0.92, 1.16, 0.25, 0xd3ad79, 'matte', 0, 0.05, 0);
  p.box(0.12, 0.018, 0.02, 0.94, 1.2, 0.28, 0x6a4a2e, 'matte', 0, 0.7, 0);
  addBowl(p, -0.99, COUNTER_Y + 0.06, 0.25, 0.13, 0xe8ddc6, 0x8d5e3f);
  addBowl(p, -0.8, COUNTER_Y + 0.06, 0.34, 0.105, 0xe8ddc6, 0x6f392e);
  addBottle(p, 0.95, COUNTER_Y + 0.01, -0.18, 0x9e4938, 0.26, 0x2f2320);
  addBottle(p, 1.03, COUNTER_Y + 0.01, -0.08, 0xd8c38e, 0.24, 0x2f2320);
  p.box(0.24, 0.26, 0.16, -1.05, 1.29, -0.25, 0xd3b384, 'matte', 0, 0.2, 0);
  p.box(0.2, 0.05, 0.12, -1.05, 1.43, -0.25, 0xb39466, 'matte', 0, 0.2, 0);

  // 挂勺和夹子的横杆
  p.stick(new THREE.Vector3(-0.55, 2.1, -0.32), new THREE.Vector3(0.65, 2.1, -0.32), 0.015, 0x513a26);
  p.stick(new THREE.Vector3(0.38, 2.1, -0.32), new THREE.Vector3(0.38, 1.88, -0.3), 0.008, 0x9d8762);
  p.cyl(0.11, 0.055, 0.035, 10, 0.38, 1.84, -0.3, 0xb5ada0, 'glossy', 0.35, 0, 0);
  p.stick(new THREE.Vector3(-0.16, 2.1, -0.32), new THREE.Vector3(-0.16, 1.9, -0.3), 0.012, 0x7f6e52);
  p.box(0.06, 0.15, 0.02, -0.16, 1.82, -0.3, 0x8c8b84, 'glossy');

  // 小凳 / 篮子靠在车侧
  p.cyl(0.3, 0.3, 0.03, 14, 0.2, COUNTER_Y + 0.02, 0.39, 0xb07849, 'matte');
  p.cyl(0.27, 0.25, 0.08, 14, 0.2, COUNTER_Y + 0.06, 0.39, 0x7a4d33, 'matte');
  // 点单小纸片
  p.box(0.09, 0.008, 0.13, 0.63, 1.17, 0.47, 0xf0e4ca, 'matte', 0, 0.3, 0);
}

/* ---------------- 十种摊位各自的设备与食物 ---------------- */

function addKaolengmian(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  p.rounded(0.97, 0.08, 0.48, 0.02, -0.18, y + 0.02, 0.02, 0x3d4142, 'glossy', 0, 0, 0, 1);
  p.box(0.86, 0.015, 0.4, -0.18, y + 0.07, 0.02, 0x5c4030, 'glossy');
  p.box(0.78, 0.006, 0.33, -0.18, y + 0.081, 0.02, 0x7a4f31, 'glossy');
  for (let i = 0; i < 3; i++) {
    p.box(0.33, 0.018, 0.25, -0.25 + i * 0.06, y + 0.095, 0.0 + i * 0.05, i === 1 ? 0xe2c58e : 0xeed7a9, 'matte', 0, 0.12, 0);
  }
  // 鸡蛋盒 + 鸡蛋
  p.box(0.3, 0.055, 0.2, 0.45, y + 0.04, 0.24, 0xb7aa8f, 'matte');
  for (let i = 0; i < 4; i++) {
    p.sphere(0.047, 0.33 + (i % 2) * 0.12, y + 0.085, 0.18 + Math.floor(i / 2) * 0.1, 0xf0d28e, 'matte', 8, 6);
  }
  // 葱花、香菜、辣酱
  addBowl(p, -0.85, y + 0.04, 0.28, 0.1, 0xe8ddc6, 0x638e55);
  addBowl(p, -0.65, y + 0.04, 0.25, 0.08, 0xe8ddc6, 0xcc4f35);
  addBottle(p, 0.84, y, 0.22, 0xc64b34, 0.24, 0x3f2921);
  addBottle(p, 0.92, y, 0.08, 0xf0e3c3, 0.23, 0x3f2921);
  // 两把铲子
  p.stick(new THREE.Vector3(-0.65, y + 0.11, 0.38), new THREE.Vector3(-0.3, y + 0.2, 0.49), 0.012, 0x5f4b34);
  p.box(0.17, 0.018, 0.1, -0.28, y + 0.2, 0.49, 0x9fa3a1, 'glossy', 0, 0.2, 0);
  p.stick(new THREE.Vector3(-0.1, y + 0.1, 0.35), new THREE.Vector3(0.2, y + 0.18, 0.52), 0.013, 0x5f4b34);
  p.box(0.16, 0.02, 0.11, 0.21, y + 0.18, 0.53, 0xadb0ab, 'glossy', 0, -0.2, 0);
  // 两份打包好的冷面，用油纸包着
  for (let i = 0; i < 2; i++) {
    p.rounded(0.35, 0.05, 0.22, 0.02, 1.02, y + 0.02 + i * 0.02, 0.32, 0xf0dfbb, 'matte', 0, -0.1 + i * 0.15, 0, 1);
  }
  p.box(0.06, 0.06, 0.2, 0.66, y + 0.05, 0.3, 0x513a2b, 'matte');
  addSteam(emitters, { x: -0.18, y: y + 0.08, z: 0.02 }, matrix, 'steam', 1);
  addSteam(emitters, { x: 0.12, y: y + 0.08, z: 0.0 }, matrix, 'oil', 2);
}

function addKaochuan(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  p.box(1.12, 0.22, 0.48, -0.12, y + 0.09, 0.02, 0x35302b, 'matte');
  p.box(1.02, 0.12, 0.39, -0.12, y + 0.2, 0.02, 0x201c18, 'matte');
  // 红炭与烤网
  for (let i = 0; i < 13; i++) {
    p.box(0.055 + (i % 3) * 0.01, 0.035, 0.25, -0.58 + i * 0.075, y + 0.28, 0.02, i % 2 ? 0xef6c32 : 0xb74b28, 'window');
  }
  for (let i = 0; i < 7; i++) {
    p.box(0.018, 0.015, 0.4, -0.55 + i * 0.15, y + 0.33, 0.02, 0x30302c, 'glossy');
  }
  // 烤串
  for (let i = 0; i < 6; i++) {
    addSkewer(p, -0.55 + i * 0.16, y + 0.33, 0.02, i % 2 ? 0x9a4c32 : 0xb35c38, 0.05, 1);
  }
  for (let i = 0; i < 4; i++) {
    addSkewer(p, -0.4 + i * 0.14, y + 0.1, 0.36, i % 2 ? 0xb15b37 : 0xcd7450, 0.12, 1);
  }
  // 调料罐、刷子和团扇
  for (let i = 0; i < 3; i++) {
    p.cyl(0.075, 0.08, 0.13, 12, 0.58 + i * 0.12, y + 0.08, 0.27, [0xd8c9a4, 0xb85e36, 0x7d8f4c][i], 'matte');
    for (let k = 0; k < 6; k++) {
      p.sphere(0.008, 0.54 + i * 0.12 + (k % 3) * 0.02, y + 0.15, 0.24 + Math.floor(k / 3) * 0.04, [0xb45b34, 0x70482d, 0xa7a252][k % 3], 'matte', 4, 3);
    }
  }
  p.stick(new THREE.Vector3(0.86, y + 0.06, 0.08), new THREE.Vector3(0.9, y + 0.24, 0.18), 0.014, 0x7c5b39);
  p.cyl(0.13, 0.13, 0.022, 14, 0.91, y + 0.25, 0.2, 0xd6bb89, 'matte', 0.4, 0, 0);
  p.box(0.14, 0.16, 0.025, 0.6, y + 0.1, 0.42, 0x864634, 'matte', 0.4, 0.2, 0);
  addSkewer(p, 0.95, y + 0.02, 0.47, 0x9f553a, 0.1, 1);
  addSteam(emitters, { x: -0.1, y: y + 0.35, z: 0.0 }, matrix, 'smoke', 3);
  addSteam(emitters, { x: 0.1, y: y + 0.32, z: 0.04 }, matrix, 'oil', 4);
}

function addBingfen(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  // 冰粉桶、红糖水、配料盘
  p.cyl(0.24, 0.2, 0.28, 16, -0.56, y + 0.14, 0.03, 0xe7ebdf, 'glossy');
  p.cyl(0.2, 0.2, 0.02, 16, -0.56, y + 0.29, 0.03, 0x6d93a2, 'glossy');
  p.cyl(0.045, 0.045, 0.23, 8, -0.56, y + 0.09, 0.03, 0x785d47, 'matte');
  p.cyl(0.14, 0.15, 0.18, 14, -0.17, y + 0.09, -0.04, 0xb86d39, 'glossy');
  p.cyl(0.12, 0.12, 0.015, 14, -0.17, y + 0.19, -0.04, 0x4f3226, 'glossy');
  // 四大碗配料：西瓜、山楂、花生、糍粑
  const toppings = [
    { x: 0.18, z: 0.14, color: 0xc54845, food: 0xd55d55 },
    { x: 0.38, z: 0.02, color: 0xe2d9c7, food: 0x9e4435 },
    { x: 0.24, z: -0.15, color: 0xe2d9c7, food: 0xc8ad73 },
    { x: 0.62, z: 0.16, color: 0xd8c2a0, food: 0xece4d4 }
  ];
  for (const t of toppings) addBowl(p, t.x, y + 0.02, t.z, 0.095, t.color, t.food);
  // 一个大玻璃碗，里面是透明冰粉
  p.cyl(0.22, 0.13, 0.12, 16, 0.46, y + 0.09, -0.12, 0xcfe1e4, 'glossy');
  for (let i = 0; i < 6; i++) {
    p.cyl(0.17 - i * 0.012, 0.17 - i * 0.012, 0.012, 14, 0.46, y + 0.13 + i * 0.012, -0.12, 0xedf2ef, 'glossy');
  }
  // 小糍粑串和红糖瓶
  for (let i = 0; i < 3; i++) {
    p.sphere(0.045, 0.87, y + 0.045 + i * 0.01, 0.31 + i * 0.03, 0xe8d8b9, 'matte', 7, 5);
    p.stick(new THREE.Vector3(0.87, y + 0.01, 0.31 + i * 0.03), new THREE.Vector3(0.87, y + 0.12, 0.31 + i * 0.03), 0.007, 0xcfb37c);
  }
  addBottle(p, -0.93, y, 0.29, 0x7b462d, 0.28, 0x35271f);
  p.box(0.34, 0.03, 0.22, 0.9, y + 0.02, 0.04, 0xd9e2df, 'glossy', 0, -0.4, 0);
  // 冷柜 / 保温桶
  p.rounded(0.42, 0.4, 0.3, 0.04, 1.08, y + 0.2, -0.24, 0xd2d7cc, 'matte', 0, 0, 0, 1);
  p.box(0.36, 0.03, 0.26, 1.08, y + 0.41, -0.24, 0xa7bfc0, 'glossy');
  p.sphere(0.13, -1.0, y + 0.14, 0.45, 0xdfe7e1, 'glossy', 10, 6);
  addSteam(emitters, { x: 0.46, y: y + 0.15, z: -0.12 }, matrix, 'steam', 5);
}

function addLuwei(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  // 不锈钢方盘，一格格老卤
  for (let i = 0; i < 3; i++) {
    const x = -0.64 + i * 0.46;
    p.box(0.42, 0.14, 0.55, x, y + 0.08, 0.02, 0x9da19a, 'glossy');
    p.box(0.36, 0.02, 0.49, x, y + 0.155, 0.02, 0x5d3728, 'glossy');
    for (let k = 0; k < 8; k++) {
      const ox = -0.12 + (k % 4) * 0.08;
      const oz = -0.13 + Math.floor(k / 4) * 0.22;
      p.rounded(0.06, 0.045, 0.07, 0.012, x + ox, y + 0.17, 0.02 + oz, k % 3 ? 0x70402b : 0x8e5634, 'matte', 0, k * 0.8, 0, 1);
    }
    addSteam(emitters, { x, y: y + 0.13, z: 0.02 }, matrix, 'steam', 6 + i);
  }
  // 吊秤：白瓷秤盘、黄铜秤杆，很有旧市场味
  p.stick(new THREE.Vector3(0.6, 2.12, -0.16), new THREE.Vector3(0.6, 1.38, -0.12), 0.012, 0x8b7249);
  p.cyl(0.15, 0.15, 0.035, 18, 0.6, 1.4, -0.1, 0xe4dcc9, 'matte', 0.15, 0, 0);
  p.torus(0.14, 0.012, 4, 14, 0.6, 1.43, -0.1, 0xb59764, 'glossy', Math.PI / 2, 0, 0);
  p.cyl(0.11, 0.11, 0.01, 18, 0.6, 1.3, -0.1, 0xf0e9da, 'glossy');
  for (let i = 0; i < 3; i++) {
    p.sphere(0.035, 0.55 + i * 0.04, 1.35, -0.1, 0x6d3f28, 'matte', 6, 4);
  }
  // 蘸料碟、纸袋、夹子
  for (let i = 0; i < 2; i++) addBowl(p, 0.82 + i * 0.13, y + 0.02, 0.31, 0.07, 0xd5cbb8, 0x8e3b2c);
  for (let i = 0; i < 3; i++) {
    p.box(0.21, 0.26, 0.12, 0.9, y + 0.13, -0.2 + i * 0.08, 0xd1b689, 'matte', 0, 0.1, 0);
  }
  p.stick(new THREE.Vector3(-0.95, y + 0.18, 0.36), new THREE.Vector3(-0.75, y + 0.22, 0.42), 0.018, 0x7b5a39);
  p.box(0.11, 0.15, 0.02, -0.72, y + 0.1, 0.42, 0x9e9c92, 'glossy', 0, 0.2, 0);
  p.box(0.3, 0.06, 0.2, 0.88, y + 0.04, 0.05, 0x8b6a45, 'matte');
  // 老卤锅在摊位后面冒着热气
  p.cyl(0.19, 0.17, 0.18, 14, 1.04, y + 0.11, 0.3, 0x52524b, 'glossy');
  p.cyl(0.15, 0.15, 0.01, 14, 1.04, y + 0.2, 0.3, 0x3b2920, 'glossy');
  addSteam(emitters, { x: 1.04, y: y + 0.2, z: 0.3 }, matrix, 'steam', 9);
}

function addNingmengcha(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  // 柠檬筐
  p.box(0.55, 0.18, 0.36, -0.6, y + 0.02, 0.14, 0x927348, 'matte');
  for (let i = 0; i < 7; i++) {
    p.sphere(0.065, -0.8 + (i % 4) * 0.1, y + 0.17 + Math.floor(i / 4) * 0.03, 0.08 + Math.floor(i / 4) * 0.09, 0xe4bf45, 'glossy', 8, 6);
  }
  // 大玻璃茶桶，金色茶汤
  p.cyl(0.2, 0.17, 0.48, 16, 0.25, y + 0.25, -0.17, 0xd7b276, 'glossy');
  p.cyl(0.19, 0.19, 0.03, 16, 0.25, y + 0.49, -0.17, 0xf0d59f, 'glossy');
  for (let i = 0; i < 4; i++) {
    p.cyl(0.185 - i * 0.004, 0.185 - i * 0.004, 0.015, 14, 0.25, y + 0.17 + i * 0.06, -0.17, 0xe0c185, 'glossy');
  }
  // 手打柠檬茶：雪克杯、量杯、杯堆
  p.cyl(0.065, 0.05, 0.28, 12, 0.68, y + 0.15, 0.06, 0xc9d8d8, 'glossy');
  p.cyl(0.068, 0.068, 0.035, 12, 0.68, y + 0.31, 0.06, 0x8e9d9b, 'glossy');
  for (let i = 0; i < 4; i++) addCupStack(p, 0.88, y + 0.01, -0.05 + i * 0.07, 0xe9e2d0);
  p.cyl(0.05, 0.04, 0.18, 10, 0.92, y + 0.1, 0.28, 0x8b4f43, 'glossy');
  // 切开的柠檬片
  for (let i = 0; i < 5; i++) {
    p.cyl(0.07, 0.07, 0.012, 12, -0.3 + i * 0.11, y + 0.015, 0.38, 0xeac94f, 'glossy');
    p.cyl(0.055, 0.055, 0.013, 12, -0.3 + i * 0.11, y + 0.022, 0.38, 0xf0df95, 'glossy');
  }
  // 薄荷小盆栽、吸管盒
  p.cyl(0.065, 0.05, 0.1, 10, 0.87, y + 0.06, 0.33, 0xa45d47, 'matte');
  for (let i = 0; i < 3; i++) {
    p.sphere(0.06, 0.84 + (i % 2) * 0.03, y + 0.14, 0.31 + i * 0.03, 0x578457, 'matte', 6, 4);
  }
  p.cyl(0.045, 0.045, 0.16, 8, -1.0, y + 0.08, 0.21, 0xe6d8b6, 'glossy');
  p.stick(new THREE.Vector3(-1.15, y + 0.02, 0.42), new THREE.Vector3(-1.0, y + 0.2, 0.45), 0.012, 0x8a6239);
  p.box(0.14, 0.03, 0.1, -0.98, y + 0.21, 0.45, 0xc9b28c, 'matte', 0, 0.2, 0);
}

function addGuoqie(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  // 水果托盘，切开的高饱和色块
  const trays = [
    { x: -0.7, z: 0.05, fruit: 0xca4b4d, rind: 0x4e7d46, label: '西瓜' },
    { x: -0.18, z: 0.03, fruit: 0xe1b83e, rind: 0xb8862e, label: '菠萝' },
    { x: 0.34, z: 0.05, fruit: 0xe08035, rind: 0xc4692b, label: '芒果' },
    { x: 0.82, z: 0.03, fruit: 0x83a351, rind: 0x5e7638, label: '奇异果' }
  ];
  for (let i = 0; i < trays.length; i++) {
    const t = trays[i];
    p.rounded(0.38, 0.12, 0.38, 0.025, t.x, y + 0.08, t.z, 0xe8dfcb, 'glossy', 0, 0, 0, 1);
    p.box(0.32, 0.02, 0.3, t.x, y + 0.145, t.z, t.fruit, 'glossy');
    for (let k = 0; k < 5; k++) {
      p.rounded(0.09, 0.05, 0.08, 0.014, t.x - 0.12 + (k % 3) * 0.1, y + 0.17, t.z - 0.08 + Math.floor(k / 3) * 0.11, k % 2 ? t.fruit : t.rind, 'glossy', 0.1, k, 0, 1);
    }
    p.box(0.14, 0.06, 0.01, t.x, y + 0.04, 0.21, 0xf1e4ce, 'matte', 0.3, 0, 0);
  }
  // 半只西瓜和一只整菠萝
  p.sphere(0.18, -1.02, y + 0.16, -0.16, 0x477d49, 'matte', 10, 7);
  p.cyl(0.16, 0.16, 0.055, 14, -1.02, y + 0.25, -0.16, 0xc9484a, 'glossy', Math.PI / 2, 0, 0);
  p.sphere(0.16, 0.38, y + 0.16, -0.25, 0xb78337, 'matte', 9, 6);
  for (let i = 0; i < 5; i++) {
    p.cone(0.045, 0.24, 5, 0.3 + (i % 3) * 0.06, y + 0.33, -0.23 + Math.floor(i / 3) * 0.05, 0x4d7a4d, 'matte', 0, 0, (i - 2) * 0.2);
  }
  // 果切杯与签字
  for (let i = 0; i < 3; i++) {
    p.cyl(0.075, 0.06, 0.16, 12, 1.05, y + 0.1, 0.3 - i * 0.13, 0xe7e1d2, 'glossy');
    p.cyl(0.062, 0.06, 0.06, 12, 1.05, y + 0.2, 0.3 - i * 0.13, i === 0 ? 0xd0524e : i === 1 ? 0xe1b73f : 0x83a151, 'glossy');
  }
  for (let i = 0; i < 3; i++) {
    p.stick(new THREE.Vector3(0.92, y + 0.01, 0.36), new THREE.Vector3(0.84, y + 0.24, 0.47), 0.008, 0xe2cfa9);
  }
  // 小刀与砧板
  p.rounded(0.42, 0.04, 0.28, 0.015, -0.36, y + 0.03, 0.36, 0xc7a06e, 'matte', 0, 0.1, 0, 1);
  p.box(0.26, 0.014, 0.06, -0.38, y + 0.06, 0.35, 0xc4c3b6, 'glossy', 0, 0.2, 0);
  p.box(0.14, 0.03, 0.035, -0.17, y + 0.06, 0.39, 0x5b3e2a, 'matte', 0, 0.2, 0);
}

function addTaoquan(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  // 后排奖品：玻璃瓶靶与绒布小玩偶
  p.box(1.72, 0.1, 0.3, 0, y + 0.07, -0.08, 0x7a5539, 'matte');
  const toyColors = [0xe3a2a0, 0x89b7a8, 0xd9b45e, 0xa6a1cf, 0xcf8e55];
  for (let i = 0; i < 6; i++) {
    const x = -0.7 + i * 0.28;
    if (i % 2 === 0) {
      p.cyl(0.047, 0.065, 0.26, 10, x, y + 0.25, -0.12, i % 3 === 0 ? 0x658d69 : 0x8d5f42, 'glossy');
      p.cyl(0.032, 0.032, 0.06, 8, x, y + 0.4, -0.12, 0x5d4631, 'matte');
    } else {
      p.sphere(0.1, x, y + 0.23, -0.1, toyColors[i], 'matte', 8, 6);
      p.sphere(0.062, x, y + 0.33, -0.08, toyColors[i], 'matte', 8, 6);
      for (const sx of [-1, 1]) {
        p.sphere(0.035, x + sx * 0.07, y + 0.38, -0.08, toyColors[i], 'matte', 6, 4);
      }
      p.sphere(0.012, x - 0.025, y + 0.34, -0.005, 0x2b2420, 'matte', 4, 3);
      p.sphere(0.012, x + 0.025, y + 0.34, -0.005, 0x2b2420, 'matte', 4, 3);
    }
  }
  // 塑料圈，桌上与地上各一叠
  const ringColors = [0xf2d46f, 0xe27069, 0x6fa9b1, 0xb58dc3];
  for (let i = 0; i < 16; i++) {
    const color = ringColors[i % ringColors.length];
    if (i < 9) {
      p.torus(0.12, 0.018, 4, 14, -0.85 + (i % 3) * 0.24, y + 0.12 + i * 0.014, 0.33, color, 'glossy', Math.PI / 2, 0, 0);
    } else {
      p.torus(0.14, 0.018, 4, 14, 0.72 + (i % 3) * 0.13, 0.16, 0.5 - Math.floor((i - 9) / 3) * 0.18, color, 'glossy', Math.PI / 2, 0, 0);
    }
  }
  // 小木牌与奖品格
  p.box(0.6, 0.42, 0.05, 0.75, y + 0.38, -0.24, 0x6c4f35, 'matte');
  for (let i = 0; i < 3; i++) {
    p.cyl(0.085, 0.085, 0.02, 12, 0.59 + i * 0.16, y + 0.4, -0.21, ringColors[(i + 1) % ringColors.length], 'glossy', Math.PI / 2, 0, 0);
  }
  p.box(0.42, 0.03, 0.01, 0.75, y + 0.25, -0.21, 0xe6d3a8, 'matte');
  // 凳子上的老板奖品袋
  p.rounded(0.24, 0.25, 0.2, 0.03, -1.05, y + 0.12, 0.28, 0xd7bc91, 'matte', 0, 0.4, 0, 1);
  p.torus(0.06, 0.012, 4, 10, -1.05, y + 0.27, 0.28, 0xc4a375, 'matte', Math.PI / 2, 0, 0);
}

function addZhachuan(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  // 双缸油锅
  p.cyl(0.32, 0.28, 0.24, 18, -0.28, y + 0.14, 0.0, 0x4d4e4a, 'glossy');
  p.cyl(0.27, 0.27, 0.015, 18, -0.28, y + 0.265, 0.0, 0x956b2d, 'glossy');
  p.cyl(0.26, 0.23, 0.12, 16, 0.3, y + 0.1, 0.0, 0x494b46, 'glossy');
  p.cyl(0.22, 0.22, 0.012, 16, 0.3, y + 0.17, 0.0, 0x9a7136, 'glossy');
  // 油花
  for (let i = 0; i < 12; i++) {
    p.sphere(0.012 + (i % 3) * 0.005, -0.38 + (i % 5) * 0.06, y + 0.276, -0.12 + Math.floor(i / 5) * 0.08, 0xeec46c, 'window', 5, 4);
  }
  // 炸篮
  for (let i = 0; i < 2; i++) {
    p.box(0.23, 0.06, 0.26, -0.38 + i * 0.33, y + 0.31, 0.0, 0x8c8c80, 'glossy');
    p.stick(new THREE.Vector3(-0.38 + i * 0.33, y + 0.3, 0.0), new THREE.Vector3(-0.3 + i * 0.33, y + 0.5, 0.06), 0.012, 0x726b5b);
    p.cyl(0.065, 0.065, 0.12, 10, -0.2 + i * 0.32, y + 0.56, 0.15, 0x3b3a35, 'matte');
  }
  // 已炸好的串串、面糊、面包糠
  for (let i = 0; i < 5; i++) {
    addSkewer(p, -0.86 + i * 0.12, y + 0.03, 0.34, i % 2 ? 0xbb8852 : 0xc89a5d, 0.08, 1);
  }
  p.box(0.38, 0.14, 0.27, 0.78, y + 0.02, 0.24, 0x9b8f7a, 'glossy');
  p.box(0.33, 0.02, 0.22, 0.78, y + 0.1, 0.24, 0xd1c08d, 'matte');
  p.box(0.27, 0.12, 0.24, 0.79, y + 0.08, -0.1, 0xb6a88c, 'glossy');
  p.box(0.21, 0.02, 0.2, 0.79, y + 0.15, -0.1, 0xe4d5aa, 'matte');
  addBottle(p, 0.97, y, 0.35, 0x9f4331, 0.23, 0x2f2220);
  addBottle(p, 0.88, y, 0.42, 0x782f2b, 0.22, 0x2f2220);
  // 防油纸托盘和等待下锅的串
  p.rounded(0.4, 0.03, 0.28, 0.02, 0.75, y + 0.01, 0.31, 0xe8dfc9, 'matte', 0, 0.1, 0, 1);
  for (let i = 0; i < 3; i++) addSkewer(p, 0.62 + i * 0.1, y + 0.03, 0.28, 0xbba276, 0.06, 1);
  addSteam(emitters, { x: -0.28, y: y + 0.27, z: 0 }, matrix, 'oil', 11);
  addSteam(emitters, { x: 0.1, y: y + 0.25, z: 0.02 }, matrix, 'steam', 12);
}

function addChoudoufu(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  p.box(0.9, 0.2, 0.45, -0.12, y + 0.08, 0.02, 0x333531, 'matte');
  for (let i = 0; i < 9; i++) {
    p.rounded(0.11, 0.08, 0.1, 0.012, -0.52 + (i % 3) * 0.23, y + 0.2 + Math.floor(i / 3) * 0.02, -0.12 + Math.floor(i / 3) * 0.13, i % 2 ? 0x3a3026 : 0x4a3a2d, 'matte', 0, 0.2, 0, 1);
  }
  for (let i = 0; i < 6; i++) {
    p.box(0.012, 0.012, 0.42, -0.52 + i * 0.15, y + 0.21, 0.02, 0x65665e, 'glossy');
  }
  // 辣椒罐、泡菜、香菜
  for (let i = 0; i < 3; i++) {
    p.cyl(0.075, 0.065, 0.15, 12, 0.52 + i * 0.15, y + 0.08, 0.32, 0xd0c5ab, 'glossy');
    p.cyl(0.066, 0.066, 0.03, 12, 0.52 + i * 0.15, y + 0.165, 0.32, [0xbc5035, 0xd6b271, 0x68905a][i], 'matte');
  }
  p.box(0.35, 0.04, 0.25, 0.85, y + 0.02, 0.03, 0xeee3ce, 'matte', 0, 0.06, 0);
  p.cyl(0.17, 0.14, 0.17, 14, 1.0, y + 0.09, -0.19, 0x6c5040, 'glossy');
  p.cyl(0.13, 0.13, 0.01, 14, 1.0, y + 0.18, -0.19, 0x5e3528, 'glossy');
  for (let i = 0; i < 2; i++) addBowl(p, -0.9 + i * 0.19, y + 0.02, 0.33, 0.08, 0xe6ddca, 0x433127);
  addSteam(emitters, { x: -0.15, y: y + 0.23, z: 0.04 }, matrix, 'steam', 13);
  addSteam(emitters, { x: 0.25, y: y + 0.2, z: -0.08 }, matrix, 'smoke', 14);
}

function addTangchaolizi(p: MarketPainter, spec: CartSpec, matrix: THREE.Matrix4, emitters: SteamEmitter[], glow: GlowSpot[]): void {
  const y = COUNTER_Y + 0.02;
  // 大铁锅、黑砂和栗子
  p.cyl(0.36, 0.28, 0.2, 20, -0.15, y + 0.12, 0.02, 0x39332c, 'glossy');
  p.cyl(0.32, 0.3, 0.02, 20, -0.15, y + 0.22, 0.02, 0x4e4033, 'glossy');
  for (let i = 0; i < 18; i++) {
    const r = 0.26 * Math.sqrt((i + 0.5) / 18);
    const a = i * 2.399;
    const x = -0.15 + Math.cos(a) * r;
    const z = 0.02 + Math.sin(a) * r;
    p.sphere(0.035, x, y + 0.245 + (i % 3) * 0.008, z, 0x6f4228, 'matte', 7, 5);
  }
  for (let i = 0; i < 7; i++) {
    p.sphere(0.011, -0.31 + (i % 4) * 0.1, y + 0.26, -0.12 + Math.floor(i / 4) * 0.14, 0xff8d42, 'window', 4, 3);
  }
  // 木铲与铁勺
  p.stick(new THREE.Vector3(-0.35, y + 0.2, -0.2), new THREE.Vector3(-0.01, y + 0.43, -0.05), 0.02, 0x855a37);
  p.box(0.15, 0.025, 0.15, 0.0, y + 0.43, -0.04, 0x9e774a, 'matte', 0.4, 0.1, 0);
  p.stick(new THREE.Vector3(0.35, y + 0.25, 0.3), new THREE.Vector3(0.49, y + 0.46, 0.36), 0.012, 0x5d4b37);
  p.cyl(0.085, 0.06, 0.05, 12, 0.51, y + 0.47, 0.37, 0x968f81, 'glossy', 0.1, 0, 0.2);
  // 纸袋和装栗子的竹篮
  for (let i = 0; i < 4; i++) {
    p.box(0.18, 0.26, 0.11, 0.85, y + 0.14, 0.25 - i * 0.02, 0xd3b487, 'matte', 0, 0.2, 0);
    p.box(0.14, 0.04, 0.08, 0.85, y + 0.27, 0.25 - i * 0.02, 0xb69264, 'matte', 0, 0.2, 0);
  }
  p.cyl(0.2, 0.16, 0.18, 14, 0.95, y + 0.09, -0.08, 0x8b6d45, 'matte');
  for (let i = 0; i < 8; i++) {
    p.sphere(0.04, 0.82 + (i % 4) * 0.08, y + 0.2, -0.13 + Math.floor(i / 4) * 0.09, 0x74452b, 'matte', 6, 4);
  }
  p.stick(new THREE.Vector3(0.55, y + 0.02, 0.4), new THREE.Vector3(0.52, y + 0.24, 0.48), 0.012, 0xb09a7c);
  // 一只蜷在麻袋上的橘猫
  p.rounded(0.45, 0.08, 0.34, 0.03, 1.08, 0.2, 0.48, 0x8a6d4a, 'matte', 0, 0.1, 0, 1);
  p.sphere(0.17, 1.06, 0.28, 0.46, 0xcf8844, 'matte', 9, 6);
  p.sphere(0.12, 1.06, 0.37, 0.46, 0xd39a57, 'matte', 8, 6);
  p.cone(0.055, 0.12, 4, 0.99, 0.46, 0.47, 0xcf8844, 'matte', 0, 0, -0.2);
  p.cone(0.055, 0.12, 4, 1.13, 0.46, 0.47, 0xcf8844, 'matte', 0, 0, 0.2);
  p.torus(0.2, 0.03, 5, 12, 1.08, 0.29, 0.5, 0xc98544, 'matte', 0.2, 0.3, 0.2);
  addSteam(emitters, { x: -0.15, y: y + 0.28, z: 0.02 }, matrix, 'smoke', 15);
}

/* ---------------- 摊主剪影 ---------------- */

function addVendor(p: MarketPainter, spec: CartSpec, index: number): void {
  const z = -0.92;
  const x = ((index * 0.37) % 0.6) - 0.3;
  const H = 1.55 + (index % 3) * 0.04;
  const coatColors = [0x252a30, 0x2b282d, 0x232d33, 0x302a28, 0x262b2b];
  const coat = coatColors[index % coatColors.length];
  const apron = spec.bodyDark;
  const skin = [0xb88462, 0xc6926d, 0xa87858, 0xc89b75][index % 4];
  const hair = 0x201a19;
  const legColor = 0x232329;

  // 腿和鞋
  p.cyl(0.07, 0.08, 0.55, 8, x - 0.095, 0.42, z, legColor, 'matte');
  p.cyl(0.07, 0.08, 0.55, 8, x + 0.095, 0.42, z, legColor, 'matte');
  p.box(0.14, 0.06, 0.23, x - 0.1, 0.14, z + 0.04, 0x1b1b1d, 'matte');
  p.box(0.14, 0.06, 0.23, x + 0.1, 0.14, z + 0.04, 0x1b1b1d, 'matte');
  // 围裙 / 上身
  p.rounded(0.44, 0.55, 0.28, 0.08, x, 0.94, z, coat, 'matte', 0, 0, 0, 2);
  p.box(0.34, 0.5, 0.02, x, 0.9, z + 0.145, apron, 'cloth');
  p.box(0.27, 0.13, 0.022, x, 1.1, z + 0.155, 0xead9ba, 'cloth');
  p.stick(new THREE.Vector3(x - 0.16, 1.22, z - 0.02), new THREE.Vector3(x + 0.11, 1.22, z - 0.02), 0.015, 0x4b3b2f);
  // 手臂姿势：有的拿勺，有的叉腰，有的在擦台面
  const pose = index % 5;
  const arm = (sx: number, ex: number, ey: number, ez: number) => {
    p.stick(
      new THREE.Vector3(x + sx * 0.23, 1.17, z + 0.01),
      new THREE.Vector3(x + ex, ey, z + ez),
      0.055,
      coat,
      'matte',
      6
    );
    p.sphere(0.055, x + ex, ey, z + ez, skin, 'matte', 7, 5);
  };
  if (pose === 0) {
    arm(-1, -0.25, 0.77, 0.24);
    arm(1, 0.3, 0.96, 0.18);
    p.stick(new THREE.Vector3(x - 0.25, 0.77, z + 0.24), new THREE.Vector3(x - 0.31, 0.67, z + 0.45), 0.012, 0x7b6444);
    p.cyl(0.07, 0.04, 0.035, 10, x - 0.32, 0.65, z + 0.47, 0x9b9b90, 'glossy', 0.3, 0, 0);
  } else if (pose === 1) {
    arm(-1, -0.32, 0.97, 0.08);
    arm(1, 0.32, 0.97, 0.08);
    p.box(0.32, 0.18, 0.1, x, 0.96, z + 0.18, 0xe0cfb2, 'matte');
  } else if (pose === 2) {
    arm(-1, -0.3, 0.92, 0.26);
    arm(1, 0.22, 0.7, 0.28);
    p.box(0.2, 0.17, 0.03, x + 0.2, 0.67, z + 0.3, 0x9b9b8e, 'glossy', 0.3, 0, 0);
  } else if (pose === 3) {
    arm(-1, -0.22, 0.94, 0.3);
    arm(1, 0.22, 0.94, 0.3);
    p.cyl(0.085, 0.085, 0.05, 14, x, 0.97, z + 0.36, 0xe3d4b6, 'glossy');
  } else {
    arm(-1, -0.35, 0.66, 0.04);
    arm(1, 0.35, 1.02, 0.06);
    p.stick(new THREE.Vector3(x + 0.35, 1.02, z + 0.06), new THREE.Vector3(x + 0.47, 1.17, z + 0.14), 0.012, 0x6f5a3d);
    p.cyl(0.05, 0.04, 0.12, 8, x + 0.48, 1.23, z + 0.15, 0x49463e, 'matte');
  }
  // 脖子 / 头
  p.cyl(0.07, 0.08, 0.09, 8, x, 1.25, z, skin, 'matte');
  p.sphere(0.17, x, 1.4, z + 0.015, skin, 'matte', 10, 7);
  // 头发 / 帽子
  const headType = (index + spec.no) % 3;
  if (headType === 0) {
    p.sphere(0.175, x, 1.44, z - 0.02, hair, 'matte', 10, 7);
    p.sphere(0.08, x + 0.02, 1.6, z - 0.08, hair, 'matte', 7, 5);
  } else if (headType === 1) {
    p.sphere(0.175, x, 1.45, z - 0.025, hair, 'matte', 10, 7);
    p.cyl(0.22, 0.22, 0.025, 12, x, 1.56, z, 0xb9a47e, 'matte');
    p.cyl(0.15, 0.17, 0.12, 12, x, 1.62, z, 0xd8c59d, 'matte');
  } else {
    p.cyl(0.19, 0.2, 0.12, 12, x, 1.53, z, 0x9b7d50, 'matte');
    p.box(0.31, 0.02, 0.22, x, 1.52, z + 0.08, 0x7d633f, 'matte');
  }
  // 五官只留很轻的一点暖色高光，远看是剪影
  p.sphere(0.015, x - 0.06, 1.42, z + 0.17, 0x2b1e1a, 'matte', 5, 4);
  p.sphere(0.015, x + 0.06, 1.42, z + 0.17, 0x2b1e1a, 'matte', 5, 4);
  p.box(0.06, 0.014, 0.01, x, 1.35, z + 0.18, 0x7d4a3d, 'matte');
}

/* ---------------- 动态小物 ---------------- */

function addDynamics(
  spec: CartSpec,
  group: THREE.Group,
  mats: MarketMaterials,
  tex: MarketTextures,
  sway: SwayItem[]
): void {
  clothMaterialRef = mats.cloth;
  const rng = spec.no * 1.9;
  // 小旗
  const flag = clothMesh(0.26, (0.48 + (spec.no % 3) * 0.08), spec.awningAlt, spec.awning);
  flag.position.set(-1.31, 2.15, 0.25);
  flag.rotation.y = 0.08;
  group.add(flag);
  sway.push({
    mesh: flag,
    baseRot: new THREE.Vector3(0.02, 0.08, 0.03),
    ampX: 0.3,
    ampZ: 0.16,
    phase: rng,
    speed: 0.8 + (spec.no % 4) * 0.12
  });

  // 手写价签 × 2
  const tagA = signMesh(tex.signUVs[`tag:${spec.id}`], 0.38, 0.19, mats.sign, true);
  tagA.position.set(-0.44, 1.91, 0.51);
  tagA.rotation.set(0.04, 0.03, -0.03);
  group.add(tagA);
  sway.push({ mesh: tagA, baseRot: new THREE.Vector3(0.04, 0.03, -0.03), ampX: 0.14, ampZ: 0.08, phase: rng + 1.2, speed: 1.15 });
  // 绳子
  const string = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.22, 4),
    new THREE.MeshBasicMaterial({ color: 0x5f4630 })
  );
  string.position.set(-0.44, 2.03, 0.51);
  group.add(string);

  const tagB = signMesh(tex.signUVs[`tag:${spec.id}`], 0.3, 0.15, mats.sign, true);
  tagB.position.set(0.58, 1.75, 0.55);
  tagB.rotation.set(0.03, -0.02, 0.08);
  group.add(tagB);
  sway.push({ mesh: tagB, baseRot: new THREE.Vector3(0.03, -0.02, 0.08), ampX: 0.1, ampZ: 0.12, phase: rng + 2.9, speed: 1.3 });

  // 挂出来的菜单牌：它也是场景里的实物，只是允许游戏靠近时再亮起来
  const menu = signMesh(tex.signUVs[`menu:${spec.id}`], 0.47, 0.56, mats.sign, true);
  menu.position.set(1.3, 1.95, 0.5);
  menu.rotation.set(0.03, -0.08, -0.06);
  menu.userData.isMenu = true;
  group.add(menu);
  sway.push({ mesh: menu, baseRot: new THREE.Vector3(0.03, -0.08, -0.06), ampX: 0.09, ampZ: 0.045, phase: rng + 0.7, speed: 0.65 });
  // 菜单上的小夹子
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.03), mats.metal);
  clip.position.set(1.3, 1.95, 0.53);
  group.add(clip);

  // 一块轻布搭在车沿，随风摆一点点
  const rag = clothMesh(0.22, 0.26, 0xcfb492, 0xa88e6f);
  rag.position.set(0.91, 1.08, 0.71);
  rag.rotation.y = -0.05;
  group.add(rag);
  sway.push({ mesh: rag, baseRot: new THREE.Vector3(0.08, -0.05, 0.02), ampX: 0.08, ampZ: 0.035, phase: rng + 3.5, speed: 0.9 });
}

/* ---------------- 主构建 ---------------- */

export function buildCarts(
  p: MarketPainter,
  mats: MarketMaterials,
  tex: MarketTextures
): CartsResult {
  const group = new THREE.Group();
  group.name = 'food-carts';
  const sway: SwayItem[] = [];
  const glows: GlowSpot[] = [];
  const emitters: SteamEmitter[] = [];
  const anchors: CartAnchor[] = [];
  const lights: CartLight[] = [];

  CARTS.forEach((spec, index) => {
    const cartGroup = new THREE.Group();
    const x = spec.side * STREET.cartX;
    const z = spec.z;
    cartGroup.position.set(x, SIDEWALK_Y, z);
    cartGroup.rotation.y = -spec.side * Math.PI / 2;
    cartGroup.name = `cart:${spec.id}`;
    group.add(cartGroup);

    const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -spec.side * Math.PI / 2);
    const localMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, SIDEWALK_Y, z),
      quat,
      new THREE.Vector3(1, 1, 1)
    );
    p.setWorldTransform(localMatrix);

    addCommon(p, spec, tex, index);
    addVendor(p, spec, index);
    switch (spec.id) {
      case 'kaolengmian':
        addKaolengmian(p, spec, localMatrix, emitters, glows);
        break;
      case 'kaochuan':
        addKaochuan(p, spec, localMatrix, emitters, glows);
        break;
      case 'bingfen':
        addBingfen(p, spec, localMatrix, emitters, glows);
        break;
      case 'luwei':
        addLuwei(p, spec, localMatrix, emitters, glows);
        break;
      case 'ningmengcha':
        addNingmengcha(p, spec, localMatrix, emitters, glows);
        break;
      case 'guoqie':
        addGuoqie(p, spec, localMatrix, emitters, glows);
        break;
      case 'taoquan':
        addTaoquan(p, spec, localMatrix, emitters, glows);
        break;
      case 'zhachuan':
        addZhachuan(p, spec, localMatrix, emitters, glows);
        break;
      case 'choudoufu':
        addChoudoufu(p, spec, localMatrix, emitters, glows);
        break;
      case 'tangchaolizi':
        addTangchaolizi(p, spec, localMatrix, emitters, glows);
        break;
    }

    // 棚下的小灯串、招牌光晕与灯笼光
    const localGlows = [
      { x: -1.3, y: 1.8, z: 0.52, color: spec.lantern, size: 0.9, strength: 0.45, phase: index * 1.1 },
      { x: 1.3, y: 1.8, z: 0.52, color: spec.lantern, size: 0.9, strength: 0.45, phase: index * 1.1 + 1.7 },
      { x: 0, y: 2.55, z: -0.26, color: 0xffc77d, size: 1.6, strength: 0.45, phase: index * 0.77 },
      { x: -0.6, y: 2.18, z: 0.31, color: 0xffd698, size: 0.4, strength: 0.2, phase: index + 0.4 },
      { x: 0.4, y: 2.18, z: 0.31, color: 0xffd698, size: 0.4, strength: 0.2, phase: index + 0.9 }
    ];
    for (const g of localGlows) {
      const v = new THREE.Vector3(g.x, g.y, g.z).applyMatrix4(localMatrix);
      glows.push({ ...g, x: v.x, y: v.y, z: v.z });
    }

    // 招牌单独点亮一点，让招牌上的字在夜景里很有存在感
    const signGlow = new THREE.Vector3(0, 2.74, -0.16).applyMatrix4(localMatrix);
    glows.push({
      x: signGlow.x,
      y: signGlow.y,
      z: signGlow.z,
      color: spec.accent,
      size: 1.35,
      strength: 0.36,
      phase: index * 0.4 + 1.3
    });

    const lightPos = new THREE.Vector3(0, 2.12, 0.62).applyMatrix4(localMatrix);
    lights.push({
      x: lightPos.x,
      y: lightPos.y,
      z: lightPos.z,
      color: spec.lantern,
      intensity: 7.2 + (index % 3) * 0.5,
      distance: 5.1,
      phase: index * 0.8
    });

    addDynamics(spec, cartGroup, mats, tex, sway);

    // 交互锚点落在地面，位于车头和街心之间
    const anchorLocal = new THREE.Vector3(0, 0.02, 1.15).applyMatrix4(localMatrix);
    anchors.push({
      id: spec.id,
      name: spec.name,
      no: spec.no,
      signature: spec.signature,
      x: anchorLocal.x,
      z: anchorLocal.z,
      side: spec.side
    });

    p.setWorldTransform(null);
  });

  return { group, sway, glows, emitters, anchors, lights };
}
