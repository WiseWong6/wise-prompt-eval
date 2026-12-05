import * as THREE from 'three';
import { GlowSpot, PALETTE, STREET } from './config';
import { MarketPainter } from './geometry';
import { MarketMaterials } from './materials';
import { MarketTextures } from './textures';

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export interface PropLight {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

export interface PropsResult {
  group: THREE.Group;
  glows: GlowSpot[];
  obstacles: Obstacle[];
  lights: PropLight[];
  sway: { mesh: THREE.Object3D; baseRot: THREE.Vector3; ampX: number; ampZ: number; phase: number; speed: number }[];
}

interface Point2 {
  x: number;
  z: number;
}

function curvePoints(a: THREE.Vector3, b: THREE.Vector3, sag: number, count: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag;
    pts.push(new THREE.Vector3(x, y, z));
  }
  return pts;
}

function addPaperLantern(
  p: MarketPainter,
  x: number,
  y: number,
  z: number,
  color: number,
  glow: GlowSpot[],
  phase: number,
  scale = 1
): void {
  p.stick(new THREE.Vector3(x, y + 0.36 * scale, z), new THREE.Vector3(x, y + 0.16 * scale, z), 0.006 * scale, 0x3f2d1f);
  p.sphere(0.165 * scale, x, y, z, color, 'window', 10, 7);
  p.torus(0.14 * scale, 0.012 * scale, 4, 10, x, y + 0.085 * scale, z, 0x9d5a37, 'matte', Math.PI / 2, 0, 0);
  p.torus(0.14 * scale, 0.012 * scale, 4, 10, x, y - 0.085 * scale, z, 0x9d5a37, 'matte', Math.PI / 2, 0, 0);
  p.box(0.115 * scale, 0.025 * scale, 0.115 * scale, x, y + 0.155 * scale, z, 0x4b2e1d, 'matte');
  p.box(0.08 * scale, 0.07 * scale, 0.08 * scale, x, y - 0.17 * scale, z, 0x4b2e1d, 'matte');
  glow.push({
    x,
    y,
    z,
    color,
    size: 1.15 * scale,
    strength: 0.38,
    phase
  });
}

function addStringLights(
  p: MarketPainter,
  glows: GlowSpot[],
  z: number,
  y: number,
  seed: number,
  count = 9
): void {
  const left = new THREE.Vector3(-5.72, y, z);
  const right = new THREE.Vector3(5.72, y, z);
  p.wire(left, right, 0.66, 0.013, 0x3d2f22, 22);
  // 两端在墙上挂的小铁环
  p.torus(0.07, 0.012, 4, 10, -5.72, y, z, 0x47372a, 'matte', Math.PI / 2, 0, 0);
  p.torus(0.07, 0.012, 4, 10, 5.72, y, z, 0x47372a, 'matte', Math.PI / 2, 0, 0);

  const pts = curvePoints(left, right, 0.66, count - 1);
  for (let i = 0; i < count; i++) {
    const pt = pts[i];
    const useLantern = i % 3 !== 1;
    if (useLantern) {
      const colors = [0xffc272, 0xffd18b, 0xf3b061, 0xffb977];
      addPaperLantern(
        p,
        pt.x,
        pt.y - 0.27,
        pt.z,
        colors[(i + seed) % colors.length],
        glows,
        seed * 0.7 + i,
        0.9 + (i % 2) * 0.1
      );
    } else {
      p.stick(new THREE.Vector3(pt.x, pt.y, pt.z), new THREE.Vector3(pt.x, pt.y - 0.14, pt.z), 0.006, 0x34271d);
      p.sphere(0.065, pt.x, pt.y - 0.17, pt.z, 0xffdd9e, 'window', 7, 5);
      glows.push({
        x: pt.x,
        y: pt.y - 0.17,
        z: pt.z,
        color: 0xffcb87,
        size: 0.6,
        strength: 0.22,
        phase: seed * 1.3 + i * 1.7
      });
    }
  }
}

function addPole(p: MarketPainter, x: number, z: number, h: number, side: -1 | 1): void {
  p.cyl(0.075, 0.095, h, 9, x, h / 2, z, 0x68635a, 'matte');
  p.cyl(0.12, 0.13, 0.18, 9, x, 0.13, z, 0x514d46, 'matte');
  // 横担
  for (let i = 0; i < 2; i++) {
    const y = h - 0.35 - i * 0.55;
    p.box(0.09, 0.08, 1.24, x, y, z, 0x514a40, 'matte');
    for (let k = 0; k < 3; k++) {
      p.cyl(0.035, 0.05, 0.11, 7, x, y + 0.1, z - 0.48 + k * 0.48, 0xd6d0bd, 'matte');
    }
    p.stick(new THREE.Vector3(x, y - 0.32, z), new THREE.Vector3(x, y + 0.01, z - 0.48), 0.013, 0x5f574a);
    p.stick(new THREE.Vector3(x, y - 0.32, z), new THREE.Vector3(x, y + 0.01, z + 0.48), 0.013, 0x5f574a);
  }
  // 变压器与绝缘子
  p.cyl(0.17, 0.16, 0.48, 10, x - side * 0.18, h - 1.24, z, 0x5c5b55, 'matte');
  p.box(0.34, 0.06, 0.22, x - side * 0.18, h - 0.98, z, 0x4f4c45, 'matte');
  // 电杆上的号码牌与反光条
  p.box(0.16, 0.22, 0.025, x + side * 0.08, 2.45, z + 0.07, 0xe8e0cd, 'matte');
  p.box(0.18, 0.02, 0.03, x, 1.18, z + 0.08, 0xe0b34d, 'glossy');
  p.box(0.18, 0.02, 0.03, x, 1.23, z + 0.08, 0x30302b, 'glossy');
  // 从杆上垂到街心的电线
  p.wire(
    new THREE.Vector3(x, h - 0.9, z),
    new THREE.Vector3(-x * 0.92, h - 1.05, z + side * 1.1),
    0.7,
    0.012,
    0x282725,
    18
  );
  p.wire(
    new THREE.Vector3(x, h - 1.45, z),
    new THREE.Vector3(-x * 0.86, h - 1.05, z - side * 1.3),
    0.9,
    0.009,
    0x282725,
    18
  );
  // 远处的另一根线上有只小鸟，晚上它也不走
  if (z > 0) {
    p.sphere(0.055, x - side * 0.7, h - 1.05 - 0.7 * 0.13, z + 1.1, 0x3d3b37, 'matte', 7, 5);
    p.sphere(0.038, x - side * 0.73, h - 1.03 - 0.7 * 0.13, z + 1.12, 0x514e47, 'matte', 7, 5);
  }
}

function addBicycle(p: MarketPainter, x: number, z: number, ry: number, color: number): void {
  // 将自行车放倒着靠在墙边：两只轮子沿 z 排开
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  const at = (lx: number, ly: number, lz: number): THREE.Vector3 =>
    new THREE.Vector3(x + lx * cos + lz * sin, ly, z - lx * sin + lz * cos);
  const wheel = (oz: number) => {
    const c = at(0, 0.33, oz);
    p.torus(0.31, 0.025, 5, 18, c.x, c.y, c.z, 0x292a2a, 'matte', 0, ry + Math.PI / 2, 0);
    p.torus(0.26, 0.01, 4, 16, c.x, c.y, c.z, 0xaaa69a, 'glossy', 0, ry + Math.PI / 2, 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const ax = c.x + Math.sin(a) * 0.23 * cos;
      const az = c.z + Math.cos(a) * 0.23 * sin;
      p.stick(new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(ax, c.y + Math.cos(a) * 0.23, az), 0.009, 0xa6a297);
    }
  };
  wheel(-0.56);
  wheel(0.56);
  // 车架
  const rear = at(0, 0.33, 0.56);
  const front = at(0, 0.33, -0.56);
  const seat = at(0, 0.77, 0.08);
  const crank = at(0, 0.34, 0.04);
  const head = at(0, 0.75, -0.34);
  const tubes: [THREE.Vector3, THREE.Vector3][] = [
    [rear, seat],
    [seat, crank],
    [crank, rear],
    [seat, head],
    [head, front],
    [crank, head]
  ];
  for (const [a, b] of tubes) p.stick(a, b, 0.018, color);
  // 车把、车座、车筐
  const handle = at(0, 0.88, -0.4);
  p.stick(at(0, 0.75, -0.34), handle, 0.015, color);
  p.stick(at(-0.24, 0.9, -0.4), at(0.24, 0.9, -0.4), 0.012, 0x8f8b80);
  p.rounded(0.22, 0.045, 0.2, 0.02, seat.x, seat.y + 0.02, seat.z, 0x4b3d31, 'matte', 0, ry, 0, 1);
  const basket = at(0, 0.85, -0.57);
  p.box(0.24, 0.18, 0.19, basket.x, basket.y, basket.z, 0x94764f, 'matte', 0, ry, 0);
  for (let k = -1; k <= 1; k++) {
    p.box(0.025, 0.17, 0.2, basket.x + k * 0.08 * cos, basket.y, basket.z - k * 0.08 * sin, 0x6f5436, 'matte', 0, ry, 0);
  }
  // 脚撑
  p.stick(at(0.04, 0.33, 0.1), at(0.24, 0.02, 0.18), 0.012, 0x4e4c45);
}

function addTableSet(
  p: MarketPainter,
  x: number,
  z: number,
  seed: number,
  obstacles: Obstacle[]
): void {
  const topColors = [0xb95145, 0x4d7d88, 0xd2af63];
  const top = topColors[seed % topColors.length];
  const y = 0.64;
  // 圆桌 / 塑料矮桌
  p.cyl(0.45, 0.45, 0.06, 18, x, y, z, top, 'glossy');
  p.cyl(0.39, 0.39, 0.02, 18, x, y + 0.04, z, 0xd9cbb1, 'matte');
  p.cyl(0.05, 0.05, 0.56, 8, x, y - 0.3, z, 0x746c60, 'matte');
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    p.stick(
      new THREE.Vector3(x, y - 0.22, z),
      new THREE.Vector3(x + Math.cos(a) * 0.32, 0.22, z + Math.sin(a) * 0.32),
      0.018,
      0x6e665a
    );
    p.box(0.14, 0.035, 0.06, x + Math.cos(a) * 0.32, 0.2, z + Math.sin(a) * 0.32, 0x5b5449, 'matte');
  }
  // 桌上吃的
  p.cyl(0.16, 0.12, 0.1, 14, x - 0.1, y + 0.09, z + 0.03, 0xe6dbc2, 'glossy');
  p.cyl(0.13, 0.13, 0.015, 14, x - 0.1, y + 0.145, z + 0.03, 0x93613b, 'matte');
  p.sphere(0.035, x - 0.14, y + 0.16, z + 0.01, 0x5f8b4a, 'matte', 5, 4);
  p.sphere(0.03, x - 0.07, y + 0.16, z + 0.06, 0xb86a39, 'matte', 5, 4);
  p.cyl(0.045, 0.05, 0.22, 8, x + 0.18, y + 0.13, z - 0.14, 0x4f6947, 'glossy');
  p.cyl(0.02, 0.02, 0.05, 6, x + 0.18, y + 0.26, z - 0.14, 0xddd2b8, 'matte');
  p.box(0.24, 0.12, 0.14, x + 0.24, y + 0.07, z + 0.15, 0xcab487, 'matte', 0, 0.4, 0);
  p.box(0.05, 0.02, 0.05, x - 0.24, y + 0.06, z - 0.24, 0xe5dcc7, 'matte', 0, 0.3, 0);

  // 塑料凳：围在桌边
  const stoolColors = [0xa9433d, 0x3f6e7e, 0xd4b05b, 0xe0d3b7];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const sx = x + Math.cos(a) * 0.9;
    const sz = z + Math.sin(a) * 0.9;
    p.cyl(0.22, 0.2, 0.035, 12, sx, 0.4, sz, stoolColors[(seed + i) % stoolColors.length], 'glossy');
    for (let k = 0; k < 3; k++) {
      const aa = (k / 3) * Math.PI * 2 + 0.2;
      p.stick(
        new THREE.Vector3(sx + Math.cos(aa) * 0.13, 0.39, sz + Math.sin(aa) * 0.13),
        new THREE.Vector3(sx + Math.cos(aa) * 0.18, 0.03, sz + Math.sin(aa) * 0.18),
        0.015,
        0x5f5a50
      );
    }
    obstacles.push({ x: sx, z: sz, r: 0.24 });
  }
  obstacles.push({ x, z, r: 0.55 });

  // 坐着的剪影客人：只给两个人，保持夜市的热闹但不抢主角
  if (seed % 2 === 0) {
    for (let i = 0; i < 2; i++) {
      const a = (i / 2) * Math.PI * 2 + 1.2;
      const sx = x + Math.cos(a) * 0.76;
      const sz = z + Math.sin(a) * 0.76;
      p.box(0.25, 0.42, 0.24, sx, 0.66, sz, 0x293035, 'matte');
      p.box(0.2, 0.18, 0.2, sx, 0.89, sz, 0x303336, 'matte');
      p.sphere(0.13, sx, 1.05, sz, 0x242526, 'matte', 9, 6);
      p.sphere(0.12, sx, 1.09, sz - 0.025, 0x1d1d1f, 'matte', 8, 6);
      p.cyl(0.065, 0.07, 0.32, 7, sx + 0.13, 0.42, sz, 0x252b2f, 'matte', 0, 0, 0.1);
      p.cyl(0.065, 0.07, 0.32, 7, sx - 0.13, 0.42, sz, 0x252b2f, 'matte', 0, 0, -0.1);
    }
  }
}

function addUtilityClutter(
  p: MarketPainter,
  x: number,
  z: number,
  seed: number,
  obstacles: Obstacle[]
): void {
  // 叠起来的塑料筐、纸箱、酒瓶
  const crateColors = [0x9f5d41, 0x4c7778, 0xb9934b];
  for (let i = 0; i < 2; i++) {
    p.rounded(0.42, 0.28, 0.32, 0.02, x, 0.2 + i * 0.28, z, crateColors[(seed + i) % 3], 'matte', 0, (i - 0.5) * 0.1, 0, 1);
    p.box(0.36, 0.22, 0.026, x, 0.2 + i * 0.28, z + 0.17, 0x3a2e24, 'matte');
    for (let k = 0; k < 3; k++) {
      p.cyl(0.035, 0.04, 0.2, 7, x - 0.13 + k * 0.13, 0.29 + i * 0.28, z, 0x6c7f62, 'glossy');
    }
  }
  p.box(0.5, 0.35, 0.38, x + 0.55, 0.28, z + 0.06, 0xa78962, 'matte', 0, 0.2, 0);
  p.box(0.44, 0.04, 0.32, x + 0.55, 0.47, z + 0.06, 0x8f704c, 'matte', 0, 0.2, 0);
  p.box(0.36, 0.28, 0.3, x + 0.53, 0.6, z + 0.03, 0xb18f64, 'matte', 0, 0.4, 0);
  p.box(0.08, 0.02, 0.2, x + 0.55, 0.47, z + 0.06, 0x4d3a29, 'matte');
  obstacles.push({ x, z, r: 0.5 });
}

function addBin(p: MarketPainter, x: number, z: number, color: number, obstacles: Obstacle[]): void {
  p.cyl(0.25, 0.22, 0.56, 12, x, 0.29, z, color, 'matte');
  p.cyl(0.27, 0.27, 0.06, 12, x, 0.59, z, color, 'glossy');
  p.cyl(0.18, 0.18, 0.03, 10, x, 0.63, z, 0x383a36, 'matte');
  p.box(0.22, 0.3, 0.02, x, 0.34, z + 0.24, 0xeee4cf, 'matte');
  p.box(0.08, 0.08, 0.01, x, 0.33, z + 0.255, 0x3f4b42, 'matte');
  obstacles.push({ x, z, r: 0.3 });
}

function addPlanter(p: MarketPainter, x: number, z: number, scale = 1, obstacles?: Obstacle[]): void {
  p.cyl(0.24 * scale, 0.19 * scale, 0.3 * scale, 10, x, 0.16 * scale, z, 0x7f5136, 'matte');
  p.cyl(0.21 * scale, 0.21 * scale, 0.02, 10, x, 0.31 * scale, z, 0x3e2b22, 'matte');
  for (let i = 0; i < 5; i++) {
    const a = i * 1.4;
    p.sphere(
      (0.14 + (i % 2) * 0.05) * scale,
      x + Math.cos(a) * 0.11 * scale,
      0.38 * scale + (i % 3) * 0.06 * scale,
      z + Math.sin(a) * 0.11 * scale,
      i % 2 ? 0x527450 : 0x3f6248,
      'matte',
      7,
      5
    );
  }
  if (scale > 1.1) {
    p.stick(new THREE.Vector3(x, 0.3, z), new THREE.Vector3(x + 0.06, 0.9 * scale, z - 0.04), 0.012, 0x5c4c36);
  }
  obstacles?.push({ x, z, r: 0.28 * scale });
}

function addVending(
  p: MarketPainter,
  tex: MarketTextures,
  mats: MarketMaterials,
  x: number,
  z: number,
  glow: GlowSpot[],
  lights: PropLight[],
  obstacles: Obstacle[]
): THREE.Mesh {
  const face = -1; // 面朝街心
  p.rounded(0.74, 1.92, 1.1, 0.045, x, 0.98, z, 0xc9cec4, 'matte', 0, 0, 0, 2);
  p.box(0.8, 0.11, 1.18, x, 1.98, z, 0x9fa89f, 'glossy');
  p.box(0.8, 0.16, 1.18, x, 0.12, z, 0x4c514b, 'matte');
  // 纹理面片只能单独建 mesh，这里交给 main 里统一构建
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.78), mats.vending);
  front.position.set(x + face * 0.376, 1.0, z);
  front.rotation.y = -Math.PI / 2;
  front.name = 'vending-front';
  p.box(0.9, 0.06, 0.06, x + face * 0.4, 1.9, z, 0x8e978d, 'glossy');
  p.box(0.12, 0.6, 0.08, x + face * 0.2, 1.2, z - 0.4, 0xc6c0ae, 'matte');
  p.box(0.35, 0.26, 0.22, x + face * 0.6, 0.32, z + 0.78, 0x35574f, 'matte');
  p.box(0.29, 0.04, 0.16, x + face * 0.6, 0.46, z + 0.78, 0xb2c5b6, 'matte');
  glow.push({ x: x + face * 0.48, y: 1.15, z, color: 0xb7e3d3, size: 2.2, strength: 0.28, phase: 2.2 });
  lights.push({ x: x + face * 0.65, y: 1.15, z, color: 0xbceade, intensity: 2.0, distance: 3.2 });
  obstacles.push({ x, z, r: 0.65 });
  return front;
}

function addCustomerSilhouettes(
  p: MarketPainter,
  x: number,
  z: number,
  angle: number,
  seed: number
): void {
  const coat = [0x252c32, 0x30262d, 0x22312f, 0x322b24][seed % 4];
  const skin = [0xb78160, 0xc38f70, 0x9d7154][seed % 3];
  const baseY = 0.14;
  const s = 0.9 + (seed % 3) * 0.05;
  p.cyl(0.075 * s, 0.085 * s, 0.5 * s, 7, x - 0.1 * s, baseY + 0.25 * s, z, 0x23262a, 'matte');
  p.cyl(0.075 * s, 0.085 * s, 0.5 * s, 7, x + 0.1 * s, baseY + 0.25 * s, z, 0x23262a, 'matte');
  p.box(0.14 * s, 0.06 * s, 0.24 * s, x - 0.11 * s, baseY + 0.03, z + 0.06, 0x1a1b1c, 'matte');
  p.box(0.14 * s, 0.06 * s, 0.24 * s, x + 0.11 * s, baseY + 0.03, z + 0.06, 0x1a1b1c, 'matte');
  p.rounded(0.43 * s, 0.55 * s, 0.26 * s, 0.09 * s, x, baseY + 0.63 * s, z, coat, 'matte', 0, angle, 0, 2);
  p.box(0.27 * s, 0.46 * s, 0.02 * s, x, baseY + 0.6 * s, z + 0.14 * s, 0x63513e, 'cloth', 0, angle, 0);
  p.box(0.3 * s, 0.045 * s, 0.025 * s, x, baseY + 0.82 * s, z + 0.145 * s, 0x3d3128, 'matte', 0, angle, 0);
  p.sphere(0.155 * s, x, baseY + 1.0 * s, z, skin, 'matte', 9, 7);
  p.sphere(0.16 * s, x, baseY + 1.04 * s, z - 0.02, 0x1f1c1c, 'matte', 9, 7);
  p.sphere(0.012, x - 0.05 * s, baseY + 1.0 * s, z + 0.14 * s, 0x281d1a, 'matte', 4, 3);
  p.sphere(0.012, x + 0.05 * s, baseY + 1.0 * s, z + 0.14 * s, 0x281d1a, 'matte', 4, 3);
  // 一只手抬起来指着餐车
  p.stick(
    new THREE.Vector3(x + 0.18 * s, baseY + 0.83 * s, z + 0.02),
    new THREE.Vector3(x + 0.28 * s, baseY + 1.0 * s, z + 0.2 * s),
    0.045 * s,
    coat,
    'matte',
    5
  );
  p.sphere(0.045 * s, x + 0.29 * s, baseY + 1.01 * s, z + 0.21 * s, skin, 'matte', 5, 4);
}


/** 一棵有层次的盆栽小树，用来收住广场两侧的边角 */
function addPottedTree(
  p: MarketPainter,
  x: number,
  z: number,
  scale: number,
  glows: GlowSpot[],
  phase: number
): void {
  p.cyl(0.45 * scale, 0.34 * scale, 0.42 * scale, 12, x, 0.24 * scale, z, 0x79543a, 'matte');
  p.cyl(0.41 * scale, 0.41 * scale, 0.03 * scale, 12, x, 0.45 * scale, z, 0x3d2c22, 'matte');
  const topY = 0.47 * scale;
  p.stick(new THREE.Vector3(x, topY, z), new THREE.Vector3(x + 0.06 * scale, topY + 1.12 * scale, z - 0.02), 0.06 * scale, 0x5c4431);
  const branchBase = topY + 0.68 * scale;
  for (let i = 0; i < 5; i++) {
    const a = i * 1.7 + 0.4;
    p.stick(
      new THREE.Vector3(x + 0.03, branchBase + i * 0.08, z - 0.01),
      new THREE.Vector3(x + Math.cos(a) * 0.42 * scale, branchBase + 0.38 * scale + i * 0.07, z + Math.sin(a) * 0.36 * scale),
      0.024 * scale,
      0x5b442e
    );
  }
  const clusters = [
    { y: 1.38, r: 0.32, x: 0.02, z: 0 },
    { y: 1.62, r: 0.37, x: -0.26, z: 0.16 },
    { y: 1.8, r: 0.33, x: 0.3, z: -0.12 },
    { y: 2.02, r: 0.3, x: 0.04, z: 0.28 },
    { y: 2.2, r: 0.24, x: -0.12, z: -0.24 },
    { y: 2.35, r: 0.19, x: 0.08, z: 0.02 }
  ];
  clusters.forEach((c, i) => {
    p.sphere(c.r * scale, x + c.x * scale, topY + c.y * scale, z + c.z * scale, i % 3 === 0 ? 0x3f6045 : i % 3 === 1 ? 0x557653 : 0x4b6c4c, 'matte', 8, 6);
  });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.8 + 0.4;
    const bx = x + Math.cos(a) * 0.33 * scale;
    const bz = z + Math.sin(a) * 0.28 * scale;
    const by = topY + (1.42 + i * 0.18) * scale;
    p.sphere(0.035 * scale, bx, by, bz, 0xffd39a, 'window', 6, 4);
    glows.push({ x: bx, y: by, z: bz, color: 0xffbd78, size: 0.4, strength: 0.14, phase: phase + i });
  }
  // 树脚的小灯和落在地上的叶子
  p.stick(new THREE.Vector3(x + 0.38 * scale, 0.1, z + 0.3 * scale), new THREE.Vector3(x + 0.46 * scale, 0.68 * scale, z + 0.37 * scale), 0.014, 0x4e3b29);
  p.sphere(0.075 * scale, x + 0.46 * scale, 0.58 * scale, z + 0.37 * scale, 0xffd091, 'window', 7, 5);
  glows.push({ x: x + 0.46 * scale, y: 0.58 * scale, z: z + 0.37 * scale, color: 0xffb86e, size: 0.55, strength: 0.16, phase: phase + 2 });
}

function addEntranceFrame(p: MarketPainter, glows: GlowSpot[]): void {
  const z = 9.35;
  for (const side of [-1, 1]) {
    const x = side * 4.38;
    p.cyl(0.06, 0.08, 3.06, 8, x, 1.65, z, 0x5b432f, 'matte');
    p.box(0.24, 0.12, 0.24, x, 0.18, z, 0x70583f, 'matte');
    p.cone(0.15, 0.14, 8, x, 3.18, z, 0x3f2c1d, 'matte');
    p.sphere(0.055, x, 3.1, z, 0xffd18c, 'window', 7, 5);
  }
  p.wire(new THREE.Vector3(-4.38, 3.08, z), new THREE.Vector3(4.38, 3.08, z), 0.26, 0.013, 0x3b2d20, 18);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = -4.38 + 8.76 * t;
    const y = 3.08 - Math.sin(t * Math.PI) * 0.26;
    p.stick(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y - 0.1, z), 0.005, 0x3b2d20);
    addPaperLantern(p, x, y - 0.3, z, i % 2 ? 0xffb96a : 0xffd79f, glows, 4.2 + i, 0.76);
  }
  // 入口边上一块小黑板
  const bx = -3.92;
  const bz = 9.02;
  p.stick(new THREE.Vector3(bx - 0.28, 0.16, bz), new THREE.Vector3(bx - 0.2, 0.85, bz), 0.016, 0x5f4630);
  p.stick(new THREE.Vector3(bx + 0.28, 0.16, bz), new THREE.Vector3(bx + 0.2, 0.85, bz), 0.016, 0x5f4630);
  p.box(0.6, 0.84, 0.05, bx, 0.65, bz, 0x29332f, 'matte');
  p.box(0.55, 0.76, 0.02, bx, 0.65, bz + 0.035, 0x38413b, 'matte');
  p.signQuad(
    { u0: 0, v0: 0.87, u1: 1, v1: 1 },
    0.52,
    0.13,
    bx,
    0.8,
    bz + 0.055,
    0,
    0,
    0,
    0xffffff,
    'sign'
  );
  p.box(0.18, 0.03, 0.06, bx, 0.5, bz + 0.05, 0xe3c48c, 'matte');
  p.box(0.13, 0.03, 0.06, bx, 0.4, bz + 0.05, 0xd7b87f, 'matte');
}

/** 一条挂在电线上的布招，前后轻轻摆动 */
function addBanner(
  p: MarketPainter,
  x: number,
  z: number,
  w: number,
  h: number,
  color: number,
  mats: MarketMaterials
): { mesh: THREE.Object3D; baseRot: THREE.Vector3; ampX: number; ampZ: number; phase: number; speed: number } {
  const g = new THREE.PlaneGeometry(w, h, 2, 5);
  const pos = g.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color(color);
  const cream = new THREE.Color(0xead7af);
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    const col = y > h * 0.18 ? cream : c;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.translate(0, -h / 2, 0);
  const mesh = new THREE.Mesh(g, mats.cloth);
  mesh.position.set(x, 4.6, z);
  mesh.rotation.y = 0.06;
  p.wire(new THREE.Vector3(x - w / 2 - 0.6, 4.62, z), new THREE.Vector3(x + w / 2 + 0.6, 4.62, z), 0.1, 0.007, 0x342b22, 8);
  return { mesh, baseRot: new THREE.Vector3(0.02, 0.06, 0.02), ampX: 0.05, ampZ: 0.03, phase: x + z, speed: 0.65 };
}

export function buildProps(
  p: MarketPainter,
  mats: MarketMaterials,
  tex: MarketTextures
): PropsResult {
  const group = new THREE.Group();
  group.name = 'street-props';
  const glows: GlowSpot[] = [];
  const obstacles: Obstacle[] = [];
  const lights: PropLight[] = [];
  const sway: PropsResult['sway'] = [];

  /* ---------- 灯笼串：整条街的主要光源节奏 ---------- */
  const stringZ = [-8.15, -4.3, -0.4, 3.5, 7.35];
  stringZ.forEach((z, i) => addStringLights(p, glows, z, 4.45 + (i % 2) * 0.18, i * 2.1 + 1, i % 2 ? 8 : 9));

  /* ---------- 电线杆与电线 ---------- */
  addPole(p, -5.74, -8.6, 6.25, -1);
  addPole(p, 5.74, -8.6, 6.1, 1);
  addPole(p, -5.74, 8.5, 6.35, -1);
  addPole(p, 5.74, 8.5, 6.2, 1);
  // 沿街的长电线，微微下垂
  p.wire(new THREE.Vector3(-5.74, 5.26, -8.6), new THREE.Vector3(-5.74, 5.3, 8.5), 0.95, 0.014, 0x272725, 38);
  p.wire(new THREE.Vector3(5.74, 5.12, -8.6), new THREE.Vector3(5.74, 5.18, 8.5), 0.9, 0.014, 0x272725, 38);
  p.wire(new THREE.Vector3(-5.74, 5.72, -8.6), new THREE.Vector3(5.74, 5.6, -8.6), 0.5, 0.012, 0x272725, 18);
  p.wire(new THREE.Vector3(-5.74, 5.62, 8.5), new THREE.Vector3(5.74, 5.5, 8.5), 0.55, 0.012, 0x272725, 18);
  // 接入楼房的细线
  for (let i = 0; i < 6; i++) {
    const z = -6.2 + i * 2.8;
    p.wire(
      new THREE.Vector3(i % 2 ? 5.74 : -5.74, 5.0 + (i % 3) * 0.2, z),
      new THREE.Vector3(i % 2 ? 9.4 : -9.2, 4.5 + (i % 2) * 0.6, z + 0.5),
      0.18,
      0.006,
      0x302e2a,
      9
    );
  }

  /* ---------- 入口的小灯架与布招 ---------- */
  addEntranceFrame(p, glows);
  const banner1 = addBanner(p, -4.93, 6.4, 0.56, 1.6, 0xb3503c, mats);
  const banner2 = addBanner(p, 4.92, -6.8, 0.56, 1.45, 0x3f6c70, mats);
  group.add(banner1.mesh, banner2.mesh);
  sway.push(banner1, banner2);

  /* ---------- 咖啡摊塑料桌 / 凳子 / 食客剪影 ---------- */
  addTableSet(p, -2.62, 5.62, 0, obstacles);
  addTableSet(p, 2.66, 1.86, 1, obstacles);
  // 车边还站着两个等餐的人，都是静态剪影
  addCustomerSilhouettes(p, 2.78, -5.12, -0.3, 1);
  addCustomerSilhouettes(p, -2.81, 2.35, 0.35, 2);
  addCustomerSilhouettes(p, -2.92, 8.15, 0.12, 3);
  addCustomerSilhouettes(p, 2.88, -0.82, -0.42, 4);
  addCustomerSilhouettes(p, -2.86, -4.75, 0.28, 5);
  addCustomerSilhouettes(p, 2.82, 4.25, -0.18, 6);

  /* ---------- 自动贩卖机 ---------- */
  const vendingFront = addVending(p, tex, mats, 5.68, 4.75, glows, lights, obstacles);
  group.add(vendingFront);

  /* ---------- 自行车 ---------- */
  addBicycle(p, -5.62, 2.3, -0.06, 0x58756e);
  addBicycle(p, 5.56, -2.4, 0.06, 0x8e5e4a);
  obstacles.push({ x: -5.62, z: 2.3, r: 0.5 });
  obstacles.push({ x: 5.56, z: -2.4, r: 0.5 });

  /* ---------- 堆货、垃圾桶、盆栽 ---------- */
  addUtilityClutter(p, -5.48, -2.65, 1, obstacles);
  addUtilityClutter(p, 5.49, 6.32, 2, obstacles);
  addUtilityClutter(p, -5.4, -5.9, 3, obstacles);
  addBin(p, 3.85, 6.2, 0x3f5b4f, obstacles);
  addBin(p, -3.9, -6.35, 0x5d4b42, obstacles);
  addPlanter(p, -5.58, 1.1, 1.2, obstacles);
  addPlanter(p, 5.56, 3.4, 1.1, obstacles);
  addPlanter(p, -5.6, -1.22, 0.95, obstacles);
  addPlanter(p, 5.55, 8.2, 1.0, obstacles);
  addPlanter(p, -5.5, 8.78, 1.25, obstacles);

  // 两把塑料凳单独散在街边，给热闹的街留一点停顿
  for (const [x, z, c] of [
    [-2.7, 3.95, 0xc9564a],
    [2.56, 7.48, 0x5a8491]
  ] as const) {
    p.cyl(0.22, 0.2, 0.035, 12, x, 0.4, z, c, 'glossy');
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      p.stick(
        new THREE.Vector3(x + Math.cos(a) * 0.14, 0.38, z + Math.sin(a) * 0.14),
        new THREE.Vector3(x + Math.cos(a) * 0.19, 0.02, z + Math.sin(a) * 0.19),
        0.014,
        0x4c4a43
      );
    }
    obstacles.push({ x, z, r: 0.24 });
  }

  // 广场两侧的两棵盆栽树，把前景的边角收住
  addPottedTree(p, -8.35, 9.82, 1.05, glows, 2.2);
  addPottedTree(p, 8.35, 9.82, 1.1, glows, 3.9);
  obstacles.push({ x: -8.35, z: 9.82, r: 0.6 });
  obstacles.push({ x: 8.35, z: 9.82, r: 0.6 });

  // 入口的两根矮铜柱，界定走道又不挡视线
  for (const side of [-1, 1] as const) {
    p.cyl(0.09, 0.11, 0.52, 10, side * 2.78, 0.28, 8.82, 0x836b4d, 'glossy');
    p.sphere(0.09, side * 2.78, 0.58, 8.82, 0xc19b62, 'glossy', 8, 6);
    obstacles.push({ x: side * 2.78, z: 8.82, r: 0.16 });
  }
  // 街道上方两串小三角旗
  for (const [z, seed] of [[1.75, 1], [-6.4, 2]] as const) {
    p.wire(new THREE.Vector3(-5.6, 4.0, z), new THREE.Vector3(5.6, 4.0, z), 0.44, 0.007, 0x3f3226, 20);
    for (let i = 0; i < 11; i++) {
      const t = (i + 0.5) / 11;
      const x = -5.6 + 11.2 * t;
      const y = 4.0 - Math.sin(t * Math.PI) * 0.44;
      const cols = [0xd1664f, 0xd7b065, 0x6c9a90, 0xad8160];
      const col = cols[(i + seed) % cols.length];
      p.stick(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y - 0.24, z), 0.003, 0x4c3b2a, 'matte', 3);
      p.box(0.2, 0.22, 0.012, x, y - 0.13, z, col, 'cloth', 0, 0, 0.785);
    }
  }
  // 墙角的一只纸箱和小猫
  p.box(0.45, 0.3, 0.38, 3.1, 0.29, 8.5, 0xb08a5d, 'matte', 0, 0.32, 0);
  p.sphere(0.13, 3.55, 0.19, 8.57, 0x5b5045, 'matte', 8, 6);
  p.sphere(0.09, 3.55, 0.31, 8.5, 0x615549, 'matte', 8, 6);
  p.cone(0.035, 0.07, 4, 3.49, 0.39, 8.49, 0x4d443b, 'matte', 0, 0, -0.2);
  p.cone(0.035, 0.07, 4, 3.61, 0.39, 8.49, 0x4d443b, 'matte', 0, 0, 0.2);
  p.box(0.19, 0.02, 0.02, 3.55, 0.22, 8.47, 0x8e7660, 'matte');
  obstacles.push({ x: 3.55, z: 8.57, r: 0.3 });

  return { group, glows, obstacles, lights, sway };
}
