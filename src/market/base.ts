import * as THREE from 'three';
import { HALF, PLINTH_H, PLINTH_LIP, STREET, PALETTE } from './config';
import { MarketMaterials } from './materials';
import { MarketTextures } from './textures';
import { MarketPainter } from './geometry';

export interface BaseResult {
  group: THREE.Group;
  painter: MarketPainter;
}

/** 方形收藏底座、直街、人行道，以及街面上经得起俯看的小细节 */
export function buildBase(mats: MarketMaterials, tex: MarketTextures, painter: MarketPainter): BaseResult {
  const group = new THREE.Group();
  group.name = 'base';

  /* ---------- 底座 ---------- */
  // 顶面比基层低 2cm：避免底座顶面与 deck 完全共面，在环绕时产生 z-fighting
  const bodyH = PLINTH_H - 0.02;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(HALF * 2, bodyH, HALF * 2),
    mats.plinth
  );
  body.position.y = -PLINTH_H + bodyH / 2;
  body.receiveShadow = true;
  body.castShadow = true;
  group.add(body);

  // 一圈深色下唇，让模型像放在展台上的收藏品
  painter.box(
    HALF * 2 + 0.22,
    PLINTH_LIP,
    HALF * 2 + 0.22,
    0,
    -PLINTH_H + PLINTH_LIP / 2 - 0.02,
    0,
    0x241b18,
    'glossy'
  );
  painter.box(
    HALF * 2 + 0.34,
    0.06,
    HALF * 2 + 0.34,
    0,
    -PLINTH_H - 0.01,
    0,
    PALETTE.brass,
    'glossy'
  );

  // 底座侧壁的两道细黄铜饰线
  for (const y of [-0.2, -1.31]) {
    painter.box(HALF * 2 + 0.04, 0.025, 0.03, 0, y, HALF + 0.01, PALETTE.brass, 'glossy');
    painter.box(HALF * 2 + 0.04, 0.025, 0.03, 0, y, -HALF - 0.01, PALETTE.brass, 'glossy');
    painter.box(0.03, 0.025, HALF * 2 + 0.04, HALF + 0.01, y, 0, PALETTE.brass, 'glossy');
    painter.box(0.03, 0.025, HALF * 2 + 0.04, -HALF - 0.01, y, 0, PALETTE.brass, 'glossy');
  }

  // 四角护角
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      painter.rounded(
        0.09,
        PLINTH_H - 0.16,
        0.09,
        0.02,
        sx * (HALF - 0.02),
        -PLINTH_H / 2,
        sz * (HALF - 0.02),
        0xb08a55,
        'glossy',
        0,
        0,
        0,
        1
      );
    }
  }

  // 顶面边缘的内嵌细线
  for (const sz of [-1, 1]) {
    painter.box(HALF * 2 - 0.3, 0.012, 0.025, 0, 0.012, sz * (HALF - 0.17), PALETTE.brass, 'glossy');
  }
  for (const sx of [-1, 1]) {
    painter.box(0.025, 0.012, HALF * 2 - 0.3, sx * (HALF - 0.17), 0.012, 0, PALETTE.brass, 'glossy');
  }

  // 铭牌：模型自己的黄铜名字牌，不是游戏 UI
  painter.box(5.42, 1.56, 0.045, 0, -0.72, HALF - 0.01, 0x161b1d, 'glossy');
  painter.box(5.26, 1.4, 0.035, 0, -0.72, HALF + 0.009, 0xb18a54, 'glossy');
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(5.15, 1.29), mats.nameplate);
  plate.position.set(0, -0.72, HALF + 0.032);
  plate.name = 'nameplate';
  group.add(plate);

  /* ---------- 顶面基层 ---------- */
  // 顶面用深色石面，边缘留出一圈收边
  const deckGeo = new THREE.BoxGeometry(HALF * 2 - 0.22, 0.12, HALF * 2 - 0.22);
  const colors = new Float32Array(deckGeo.attributes.position.count * 3);
  const deckColor = new THREE.Color(0x8a7b65);
  for (let i = 0; i < deckGeo.attributes.position.count; i++) {
    const ny = deckGeo.attributes.normal.getY(i);
    const k = ny > 0.6 ? 1 : 0.72;
    colors[i * 3] = deckColor.r * k;
    colors[i * 3 + 1] = deckColor.g * k;
    colors[i * 3 + 2] = deckColor.b * k;
  }
  deckGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const deck = new THREE.Mesh(deckGeo, mats.matte);
  deck.position.y = -0.06;
  deck.receiveShadow = true;
  group.add(deck);

  /* ---------- 街道 ---------- */
  const asphaltPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(STREET.halfWidth * 2, STREET.z1 - STREET.z0),
    mats.asphalt
  );
  asphaltPlane.rotation.x = -Math.PI / 2;
  // 与 0 高度的基层拉开 2cm，避免远景地面在深度缓冲里打架
  asphaltPlane.position.set(0, 0.02, (STREET.z0 + STREET.z1) / 2);
  asphaltPlane.receiveShadow = true;
  asphaltPlane.name = 'street';
  group.add(asphaltPlane);

  // 中央一道很窄的深色排水石带，像一条引导视线的暗线
  painter.box(0.46, 0.012, STREET.z1 - STREET.z0 - 0.1, 0, 0.026, 0, 0x3f3e3d, 'glossy');
  for (let z = STREET.z0 + 0.8; z < STREET.z1 - 0.4; z += 1.55) {
    painter.box(0.54, 0.014, 0.035, 0, 0.032, z, 0x8f7651, 'glossy');
  }

  // 沥青上的细纹、旧补线、散落的小纸片
  for (let i = 0; i < 18; i++) {
    const z = STREET.z0 + 0.5 + ((i * 2.39) % (STREET.z1 - STREET.z0 - 1));
    const x = ((i * 0.83) % 2.6) - 1.3;
    if (i % 4 === 0) {
      painter.box(0.38 + (i % 3) * 0.12, 0.006, 0.018, x, 0.028, z, 0x4a4c50, 'matte');
    } else if (i % 4 === 1) {
      painter.box(0.09, 0.004, 0.06, x, 0.029, z, 0xc0a77f, 'glossy');
    } else if (i % 4 === 2) {
      painter.box(0.2, 0.004, 0.02, x, 0.03, z, 0x8b6a4b, 'matte');
    }
  }

  /* ---------- 人行道 ---------- */
  const sidewalkW = 2.86;
  const sidewalkX = STREET.halfWidth + sidewalkW / 2 + 0.06;
  for (const side of [-1, 1] as const) {
    const walk = new THREE.Mesh(
      new THREE.BoxGeometry(sidewalkW, 0.13, STREET.z1 - STREET.z0 + 0.14),
      mats.sidewalk
    );
    walk.position.set(side * sidewalkX, 0.065, (STREET.z0 + STREET.z1) / 2);
    walk.receiveShadow = true;
    walk.castShadow = true;
    group.add(walk);

    // 路缘石
    painter.rounded(
      0.17,
      0.17,
      STREET.z1 - STREET.z0 + 0.12,
      0.045,
      side * (STREET.halfWidth + 0.06),
      0.09,
      0,
      0x9d9382,
      'matte',
      0,
      0,
      0,
      2
    );
    // 排水沟盖板：一段一段的暖铜色
    for (let z = STREET.z0 + 0.8; z < STREET.z1 - 0.3; z += 2.4) {
      painter.box(0.2, 0.015, 0.62, side * (STREET.halfWidth + 0.22), 0.027, z, 0x6b5037, 'glossy');
      for (let k = -0.22; k <= 0.22; k += 0.11) {
        painter.box(0.15, 0.01, 0.018, side * (STREET.halfWidth + 0.22), 0.038, z + k, 0x2b2925, 'matte');
      }
    }
  }

  // 人行道靠建筑的一侧收边
  for (const side of [-1, 1] as const) {
    painter.box(0.13, 0.1, STREET.z1 - STREET.z0 + 0.14, side * 5.94, 0.06, 0, 0x8a7b67, 'matte');
  }

  // 街尾的地面暖色门槛线与前端的石刻编号
  painter.box(5.7, 0.018, 0.11, 0, 0.027, STREET.z0 + 0.35, 0xa68558, 'glossy');
  painter.box(5.7, 0.018, 0.11, 0, 0.027, STREET.z1 - 0.35, 0xa68558, 'glossy');

  // 井盖
  for (const [x, z, r] of [
    [-1.28, 4.8, 0.42],
    [1.9, -1.7, 0.34],
    [0.5, -7.9, 0.3]
  ] as const) {
    painter.cyl(r, r, 0.025, 18, x, 0.028, z, 0x575048, 'glossy');
    painter.cyl(r * 0.86, r * 0.86, 0.008, 18, x, 0.043, z, 0x62594f, 'glossy');
    for (let k = -0.5; k <= 0.5; k += 0.25) {
      painter.box(r * 1.55, 0.004, 0.012, x, 0.048, z + k * r, 0x3d3833, 'matte');
    }
  }

  // 前街入口的两只小石墩
  for (const side of [-1, 1] as const) {
    painter.rounded(0.24, 0.34, 0.24, 0.06, side * 3.02, 0.22, 8.82, 0x8b7d68, 'matte', 0, 0, 0, 2);
    painter.rounded(0.3, 0.06, 0.3, 0.03, side * 3.02, 0.4, 8.82, 0x6b5c4c, 'matte', 0, 0, 0, 2);
  }

  // 几片被风吹到街心的落叶与包装纸
  const leafColors = [0x9a7b42, 0xb58c4e, 0x78643e];
  for (let i = 0; i < 14; i++) {
    const z = STREET.z0 + 2 + ((i * 1.73) % (STREET.z1 - STREET.z0 - 4));
    const x = ((i * 1.21) % 4.8) - 2.4;
    painter.box(0.055, 0.003, 0.022, x, 0.033, z, leafColors[i % leafColors.length], 'matte', 0, (i * 0.7) % 3.14);
  }


  /* ---------- 前场小广场：入口外的最后一段铺地，让底座边缘不空 ---------- */
  const plazaZ0 = 8.72;
  const plazaZ1 = 11.16;
  const plazaHalf = 10.72;
  // 底色石面
  painter.box(plazaHalf * 2, 0.06, plazaZ1 - plazaZ0, 0, 0.045, (plazaZ0 + plazaZ1) / 2, 0x837764, 'matte');
  // 大块石板，一处暖一处冷，给近景一点手工铺地的节奏
  const tileW = 1.18;
  const tileD = 0.8;
  const cols = 18;
  for (let iz = 0; iz < 3; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const tx = -plazaHalf + tileW / 2 + ix * tileW;
      const tz = plazaZ0 + tileD / 2 + iz * tileD + 0.03;
      const tint = (ix + iz) % 3 === 0 ? 0x9a8b73 : (ix + iz) % 3 === 1 ? 0x8f816b : 0x958772;
      painter.box(tileW - 0.05, 0.022, tileD - 0.045, tx, 0.079, tz, tint, 'matte');
    }
  }
  // 底座左右两条窄石沿，把楼后的暗地收进一个完整的模型边框
  for (const side of [-1, 1] as const) {
    painter.box(0.42, 0.035, 20.4, side * (HALF - 0.27), 0.018, -0.35, 0x887963, 'matte');
    painter.box(0.035, 0.012, 20.4, side * (HALF - 0.47), 0.034, -0.35, PALETTE.brass, 'glossy');
  }
  // 广场两侧的窄花池和木凳
  for (const side of [-1, 1] as const) {
    painter.rounded(0.7, 0.32, 1.45, 0.045, side * 5.5, 0.2, 9.55, 0x6f553c, 'matte', 0, 0, 0, 2);
    painter.box(0.6, 0.04, 1.32, side * 5.5, 0.36, 9.55, 0x3c2c22, 'matte');
    for (let k = 0; k < 4; k++) {
      painter.sphere(0.2 + (k % 2) * 0.04, side * 5.5 + (k % 2) * 0.18 - side * 0.05, 0.52, 9.12 + k * 0.28, k % 2 ? 0x577450 : 0x3d5d45, 'matte', 7, 5);
    }
    // 背向街道的长凳
    painter.box(1.55, 0.08, 0.38, side * 3.35, 0.36, 10.24, 0x8b6643, 'matte');
    painter.box(1.55, 0.24, 0.055, side * 3.35, 0.55, 10.42, 0x775433, 'matte');
    for (const zz of [10.06, 10.42]) {
      painter.stick(
        new THREE.Vector3(side * 3.35 - 0.6, 0.1, zz + 0.09),
        new THREE.Vector3(side * 3.35 - 0.6, 0.36, zz),
        0.028,
        0x4e3b2b
      );
      painter.stick(
        new THREE.Vector3(side * 3.35 + 0.6, 0.1, zz + 0.09),
        new THREE.Vector3(side * 3.35 + 0.6, 0.36, zz),
        0.028,
        0x4e3b2b
      );
    }
    // 场边的小纸灯，照一下底座边缘
    painter.stick(new THREE.Vector3(side * 4.62, 0.06, 10.62), new THREE.Vector3(side * 4.62, 1.2, 10.62), 0.018, 0x51402e);
    painter.sphere(0.13, side * 4.62, 1.1, 10.62, 0xffd394, 'window', 9, 6);
    painter.torus(0.105, 0.012, 4, 10, side * 4.62, 1.04, 10.62, 0x8f4d30, 'matte', Math.PI / 2, 0, 0);
    painter.box(0.11, 0.03, 0.11, side * 4.62, 1.23, 10.62, 0x4b2f1f, 'matte');
  }
  // 入口两侧地面的金色嵌线
  painter.box(9.6, 0.012, 0.035, 0, 0.092, plazaZ0 - 0.05, PALETTE.brass, 'glossy');
  painter.box(9.6, 0.012, 0.035, 0, 0.092, plazaZ1 + 0.04, PALETTE.brass, 'glossy');
  // 广场上的一小块“夜市”地面旧漆字，用黄铜条拼出简单的框
  painter.box(2.1, 0.012, 0.035, 0, 0.095, 9.94, 0xb69662, 'matte');
  painter.box(2.1, 0.012, 0.035, 0, 0.095, 10.2, 0xb69662, 'matte');
  painter.box(0.035, 0.012, 0.29, -1.04, 0.095, 10.07, 0xb69662, 'matte');
  painter.box(0.035, 0.012, 0.29, 1.04, 0.095, 10.07, 0xb69662, 'matte');
  for (let i = 0; i < 5; i++) {
    painter.box(0.22, 0.012, 0.04, -0.68 + i * 0.34, 0.096, 10.07, i % 2 ? 0x8e7351 : 0xa98b61, 'matte', 0, 0, i % 2 ? 0.18 : -0.12);
  }

  return { group, painter };
}

/** 底座底部的一团柔影，让模型不像悬在背景里。它只是一张放在模型下面的软光片。 */
export function buildBaseShadow(tex: MarketTextures): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex.shadow,
    color: 0x000000,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    toneMapped: false
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -PLINTH_H - 0.1;
  mesh.renderOrder = -2;
  return mesh;
}
