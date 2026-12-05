import * as THREE from 'three';
import { RainyMats, GLOW_TEX } from './materials';
import { RainyTextures } from './textures';
import { STORE } from './config';
import { GeoBatch, PRODUCT_COLORS } from './batch';

export interface InteriorResult {
  group: THREE.Group;
  transparent: THREE.Group;
}

function rndFactory(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function bx(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = true;
  return m;
}

/** 一排同色商品，货架感更真实 */
function stockRun(
  batch: GeoBatch,
  x0: number,
  x1: number,
  y: number,
  z: number,
  depth: number,
  rnd: () => number,
  scale = 1
) {
  let x = x0;
  while (x < x1 - 0.05) {
    const color = PRODUCT_COLORS[(rnd() * PRODUCT_COLORS.length) | 0];
    const run = 2 + ((rnd() * 4) | 0);
    const h = (0.11 + rnd() * 0.15) * scale;
    const d = (0.06 + rnd() * 0.05) * scale;
    for (let i = 0; i < run && x < x1 - 0.04; i++) {
      const w = (0.07 + rnd() * 0.05) * scale;
      batch.addBox(
        Math.min(w, x1 - x),
        h,
        d,
        x + w / 2,
        y + h / 2,
        z + depth / 2,
        rnd() > 0.86 ? PRODUCT_COLORS[(rnd() * PRODUCT_COLORS.length) | 0] : color
      );
      x += w + 0.012;
    }
  }
}

export function buildInterior(mats: RainyMats, tex: RainyTextures): InteriorResult {
  const group = new THREE.Group();
  const transparent = new THREE.Group();
  const baseY = 0.12;
  const rnd = rndFactory(20261118);

  /* ================= 饮料冷柜（后墙） ================= */
  const fridgeX0 = 2.85;
  const fridgeX1 = 6.9;
  const fridgeZ = -7.84;
  const fridgeW = fridgeX1 - fridgeX0;
  const fridgeBody = bx(fridgeW, 2.3, 0.72, mats.fridgeBody, (fridgeX0 + fridgeX1) / 2, baseY + 1.15, fridgeZ + 0.36);
  group.add(fridgeBody);
  const fridgeBase = bx(fridgeW, 0.32, 0.76, mats.darkMetal, (fridgeX0 + fridgeX1) / 2, baseY + 0.16, fridgeZ + 0.38);
  group.add(fridgeBase);
  // 冷柜内胆发光背板
  const innerBack = new THREE.Mesh(
    new THREE.PlaneGeometry(fridgeW - 0.2, 1.9),
    new THREE.MeshBasicMaterial({ color: 0xfff7e6 })
  );
  innerBack.position.set((fridgeX0 + fridgeX1) / 2, baseY + 1.28, fridgeZ + 0.06);
  group.add(innerBack);
  // 内部灯带
  const innerStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(fridgeW - 0.2, 0.09),
    new THREE.MeshBasicMaterial({ color: 0xeafff7 })
  );
  innerStrip.position.set((fridgeX0 + fridgeX1) / 2, baseY + 2.26, fridgeZ + 0.1);
  group.add(innerStrip);

  // 四层饮料
  const drinks = new GeoBatch();
  const shelvesY = [baseY + 0.48, baseY + 0.94, baseY + 1.4, baseY + 1.86, baseY + 2.18];
  shelvesY.forEach((sy, si) => {
    // 层板
    group.add(bx(fridgeW - 0.16, 0.03, 0.5, mats.shelfLight, (fridgeX0 + fridgeX1) / 2, sy - 0.02, fridgeZ + 0.34));
    const count = 16;
    for (let i = 0; i < count; i++) {
      const x = fridgeX0 + 0.18 + (i / (count - 1)) * (fridgeW - 0.4);
      const col = PRODUCT_COLORS[(rnd() * PRODUCT_COLORS.length) | 0];
      const r = 0.043 + rnd() * 0.012;
      const h = si === 4 ? 0.16 : 0.2 + rnd() * 0.06;
      drinks.addCyl(r, h, x, sy + h / 2, fridgeZ + 0.36 + rnd() * 0.08, col, 7);
      drinks.addCyl(r * 0.55, 0.035, x, sy + h + 0.015, fridgeZ + 0.36, 0x2f7f7a, 6);
    }
  });
  group.add(drinks.build(mats.product));

  // 冷柜玻璃门 + 门框
  const doorCount = 4;
  const dw = fridgeW / doorCount;
  for (let i = 0; i < doorCount; i++) {
    const dx = fridgeX0 + dw * (i + 0.5);
    group.add(bx(0.06, 2.14, 0.06, mats.metalPole, fridgeX0 + dw * i, baseY + 1.26, fridgeZ + 0.72));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.12, 1.92), mats.glass);
    pane.position.set(dx, baseY + 1.3, fridgeZ + 0.73);
    pane.layers.set(1);
    transparent.add(pane);
    group.add(bx(dw - 0.1, 0.05, 0.07, mats.metalPole, dx, baseY + 2.26, fridgeZ + 0.72));
    group.add(bx(0.035, 1.9, 0.035, mats.metalPole, dx, baseY + 1.3, fridgeZ + 0.745));
  }
  group.add(bx(0.06, 2.14, 0.06, mats.metalPole, fridgeX1, baseY + 1.26, fridgeZ + 0.72));
  // 冷柜顶端灯箱
  const fridgeHeader = bx(fridgeW + 0.1, 0.26, 0.1, mats.bandTeal, (fridgeX0 + fridgeX1) / 2, baseY + 2.5, fridgeZ + 0.7);
  group.add(fridgeHeader);
  const fridgeSign = new THREE.Mesh(new THREE.PlaneGeometry(fridgeW - 0.3, 0.19), mats.hangSign[0]);
  fridgeSign.position.set((fridgeX0 + fridgeX1) / 2, baseY + 2.5, fridgeZ + 0.755);
  group.add(fridgeSign);

  /* ================= 靠墙便当 / 冷藏架（西墙后段） ================= */
  const wallShelfZ0 = -7.7;
  const wallShelfZ1 = -4.6;
  const shelfH = 1.9;
  group.add(
    bx(0.12, shelfH, Math.abs(wallShelfZ1 - wallShelfZ0), mats.shelfLight, STORE.x0 + 0.2, baseY + shelfH / 2, (wallShelfZ0 + wallShelfZ1) / 2)
  );
  const bento = new GeoBatch();
  const bY = [baseY + 0.28, baseY + 0.72, baseY + 1.16, baseY + 1.6];
  bY.forEach((sy) => {
    group.add(bx(0.5, 0.03, Math.abs(wallShelfZ1 - wallShelfZ0), mats.shelfLight, STORE.x0 + 0.5, sy - 0.02, (wallShelfZ0 + wallShelfZ1) / 2));
    for (let i = 0; i < 9; i++) {
      const z = wallShelfZ0 + 0.18 + i * 0.32;
      const n = 2 + ((rnd() * 3) | 0);
      for (let k = 0; k < n; k++) {
        bento.addBox(0.22, 0.09, 0.2, STORE.x0 + 0.62 - k * 0.02, sy + 0.05, z, PRODUCT_COLORS[(rnd() * 6) | 0]);
      }
    }
  });
  group.add(bento.build(mats.product));
  // 端头价格牌
  const endSign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.34), mats.bandTeal);
  endSign.rotation.y = Math.PI / 2;
  endSign.position.set(STORE.x0 + 0.74, baseY + 1.98, -6.2);
  group.add(endSign);

  /* ================= 收银台 ================= */
  const ctrX = 1.15;
  const ctrZ = -4.95;
  const counter = bx(2.7, 0.92, 0.82, mats.counterWood, ctrX, baseY + 0.46, ctrZ);
  group.add(counter);
  const ctrTop = bx(2.86, 0.07, 0.94, mats.counterTop, ctrX, baseY + 0.95, ctrZ);
  group.add(ctrTop);
  const ctrBand = bx(2.72, 0.16, 0.84, mats.bandTeal, ctrX, baseY + 0.2, ctrZ);
  group.add(ctrBand);
  // 收银机
  const regBase = bx(0.42, 0.1, 0.34, mats.metalFrame, 0.35, baseY + 1.04, ctrZ - 0.1);
  group.add(regBase);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.3, 0.03), mats.hotSnack);
  screen.position.set(0.35, baseY + 1.26, ctrZ - 0.05);
  screen.rotation.x = -0.22;
  group.add(screen);
  const screenGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.24),
    new THREE.MeshBasicMaterial({ color: 0xbfe8d8 })
  );
  screenGlow.position.set(0.35, baseY + 1.265, ctrZ - 0.028);
  screenGlow.rotation.x = -0.22;
  group.add(screenGlow);
  // 读卡器与零钱盘
  group.add(bx(0.16, 0.05, 0.22, mats.shelfLight, 1.02, baseY + 1.02, ctrZ + 0.16));
  group.add(bx(0.34, 0.04, 0.26, mats.metalPole, 1.5, baseY + 1.02, ctrZ + 0.1));
  // 收银台后的关东煮 / 热食柜
  const hotX = 1.9;
  const hotZ = -6.1;
  group.add(bx(1.0, 0.88, 0.62, mats.shelfLight, hotX, baseY + 0.44, hotZ));
  group.add(bx(1.04, 0.06, 0.66, mats.counterTop, hotX, baseY + 0.9, hotZ));
  const hotGlass = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.5, 0.56), mats.glass);
  hotGlass.position.set(hotX, baseY + 1.18, hotZ);
  hotGlass.layers.set(1);
  transparent.add(hotGlass);
  const hotTop = bx(1.0, 0.05, 0.6, mats.metalPole, hotX, baseY + 1.45, hotZ);
  group.add(hotTop);
  const hotFood = new GeoBatch();
  for (let i = 0; i < 12; i++) {
    hotFood.addBox(0.14, 0.09, 0.1, hotX - 0.4 + (i % 4) * 0.24, baseY + 0.99, hotZ - 0.2 + ((i / 4) | 0) * 0.2, i % 3 === 0 ? 0xe8b04a : 0xd98a4f);
  }
  group.add(hotFood.build(mats.product));
  // 咖啡机
  const coffeeX = 0.55;
  const coffeeZ = -6.15;
  group.add(bx(0.46, 0.62, 0.42, mats.darkMetal, coffeeX, baseY + 1.2, coffeeZ));
  const coffeePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), mats.hotSnack);
  coffeePanel.position.set(coffeeX, baseY + 1.34, coffeeZ + 0.215);
  group.add(coffeePanel);
  group.add(bx(0.5, 0.06, 0.46, mats.metalPole, coffeeX, baseY + 0.9, coffeeZ));
  // 咖啡杯堆
  const cups = new GeoBatch();
  for (let i = 0; i < 6; i++) cups.addCyl(0.035, 0.1, coffeeX + 0.36, baseY + 0.96 + i * 0.055, coffeeZ + 0.1, 0xfff4e2, 7);
  group.add(cups.build(mats.product));

  // 后场工作台
  group.add(bx(1.9, 0.9, 0.6, mats.shelfLight, -0.1, baseY + 0.45, -6.4));
  group.add(bx(1.94, 0.05, 0.64, mats.counterTop, -0.1, baseY + 0.92, -6.4));
  // 后场门帘
  const noren = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), mats.bandTeal);
  noren.position.set(0.1, baseY + 2.55, STORE.z0 + 0.18);
  group.add(noren);

  /* ================= 香烟架（后墙左） ================= */
  const cigX0 = -0.95;
  const cigX1 = 2.5;
  group.add(bx(cigX1 - cigX0, 1.5, 0.22, mats.shelfDark, (cigX0 + cigX1) / 2, baseY + 1.85, -7.72));
  const cigs = new GeoBatch();
  const cigColors = [0xf3ede0, 0xfff8ec, 0x8fe4d2, 0xffd166, 0xf6a1a8, 0x9ec3f0, 0xffffff];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 22; c++) {
      cigs.addBox(0.1, 0.16, 0.05, cigX0 + 0.12 + c * 0.15, baseY + 1.28 + r * 0.22, -7.6, cigColors[(r + c) % cigColors.length]);
    }
  }
  group.add(cigs.build(mats.product));
  const cigLight = new THREE.Mesh(new THREE.PlaneGeometry(cigX1 - cigX0 - 0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff8e2 }));
  cigLight.position.set((cigX0 + cigX1) / 2, baseY + 2.62, -7.6);
  group.add(cigLight);

  /* ================= 中岛货架 A / B ================= */
  const gondola = (cx: number, cz: number, len: number, label: THREE.Material) => {
    const h = 1.36;
    const depth = 0.9;
    group.add(bx(len, 0.12, depth, mats.shelfDark, cx, baseY + 0.06, cz));
    group.add(bx(len, h, 0.06, mats.shelfLight, cx, baseY + h / 2, cz));
    const gb = new GeoBatch();
    const tiers = [baseY + 0.34, baseY + 0.68, baseY + 1.02, baseY + 1.3];
    tiers.forEach((ty, ti) => {
      group.add(bx(len, 0.028, depth, mats.shelfLight, cx, ty - 0.015, cz));
      // 前后两面摆货
      if (ti < 3) {
        stockRun(gb, cx - len / 2 + 0.08, cx + len / 2 - 0.08, ty, cz + 0.02, depth / 2 - 0.06, rnd);
        stockRun(gb, cx - len / 2 + 0.08, cx + len / 2 - 0.08, ty, cz - 0.02, -(depth / 2 - 0.06), rnd);
      }
      // 价签条
      const strip1 = bx(len, 0.05, 0.012, mats.paper, cx, ty - 0.01, cz + depth / 2 + 0.005);
      strip1.castShadow = false;
      group.add(strip1);
      const strip2 = bx(len, 0.05, 0.012, mats.paper, cx, ty - 0.01, cz - depth / 2 - 0.005);
      strip2.castShadow = false;
      group.add(strip2);
    });
    group.add(gb.build(mats.product));
    // 顶部吊牌
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.36), label);
    sign.position.set(cx, baseY + 1.72, cz + 0.05);
    sign.rotation.y = 0;
    group.add(sign);
    // 吊杆
    for (const sx of [-0.62, 0.62]) {
      group.add(bx(0.02, 0.62, 0.02, mats.metalPole, cx + sx, baseY + 1.95, cz + 0.05));
    }
  };
  gondola(2.35, -1.95, 4.2, mats.hangSign[1]);
  gondola(2.35, -3.55, 4.2, mats.hangSign[2]);

  /* ================= 杂志架（窗前） ================= */
  const magX0 = 4.55;
  const magX1 = 6.85;
  const magZ = -0.05;
  group.add(bx(magX1 - magX0, 0.9, 0.5, mats.shelfLight, (magX0 + magX1) / 2, baseY + 0.45, magZ - 0.1));
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(magX1 - magX0 - 0.06, 0.5), mats.magazine);
    p.position.set((magX0 + magX1) / 2, baseY + 0.5 + i * 0.46, magZ + 0.22 - i * 0.045);
    p.rotation.x = -0.14;
    group.add(p);
    // 层板
    const sh = bx(magX1 - magX0, 0.03, 0.22, mats.shelfLight, (magX0 + magX1) / 2, baseY + 0.26 + i * 0.42, magZ + 0.1 - i * 0.04);
    group.add(sh);
  }
  // 雑誌灯箱
  const magHead = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.26), mats.bandTeal);
  magHead.position.set((magX0 + magX1) / 2, baseY + 1.72, magZ + 0.16);
  group.add(magHead);
  const magTop = new THREE.Mesh(new THREE.PlaneGeometry(magX1 - magX0 - 0.1, 0.22), mats.bandTeal);
  magTop.position.set((magX0 + magX1) / 2, baseY + 1.62, magZ + 0.12);
  group.add(magTop);

  /* ================= 东墙货架 ================= */
  const eastZ0 = -5.4;
  const eastZ1 = -0.9;
  group.add(bx(0.1, 1.5, eastZ1 - eastZ0, mats.shelfLight, 6.86, baseY + 0.75, (eastZ0 + eastZ1) / 2));
  const eastGoods = new GeoBatch();
  [baseY + 0.34, baseY + 0.7, baseY + 1.06, baseY + 1.4].forEach((sy, ti) => {
    group.add(bx(0.42, 0.03, eastZ1 - eastZ0, mats.shelfLight, 6.66, sy - 0.015, (eastZ0 + eastZ1) / 2));
    if (ti < 3) {
      let z = eastZ0 + 0.08;
      while (z < eastZ1 - 0.1) {
        const w = 0.1 + rnd() * 0.12;
        const h = 0.1 + rnd() * 0.14;
        eastGoods.addBox(0.3, h, w, 6.66, sy + h / 2, z + w / 2, PRODUCT_COLORS[(rnd() * PRODUCT_COLORS.length) | 0]);
        z += w + 0.02;
      }
    }
    const strip = bx(0.01, 0.05, eastZ1 - eastZ0, mats.paper, 6.44, sy - 0.01, (eastZ0 + eastZ1) / 2);
    group.add(strip);
  });
  group.add(eastGoods.build(mats.product));
  // 端头小灯箱
  const eastHead = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.2), mats.bandTeal);
  eastHead.rotation.y = -Math.PI / 2;
  eastHead.position.set(6.42, baseY + 1.62, -3.1);
  group.add(eastHead);

  /* ================= 冰淇淋冷柜 ================= */
  const iceX = 5.35;
  const iceZ = -2.05;
  group.add(bx(1.25, 0.82, 0.66, mats.fridgeBody, iceX, baseY + 0.41, iceZ));
  group.add(bx(1.29, 0.06, 0.7, mats.metalPole, iceX, baseY + 0.85, iceZ));
  const iceGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.52), mats.glass);
  iceGlass.rotation.x = -Math.PI / 2;
  iceGlass.position.set(iceX, baseY + 0.9, iceZ);
  iceGlass.layers.set(1);
  transparent.add(iceGlass);
  const iceTop = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.56),
    new THREE.MeshBasicMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.55 })
  );
  iceTop.rotation.x = -Math.PI / 2;
  iceTop.position.set(iceX, baseY + 0.72, iceZ);
  group.add(iceTop);
  const iceInside = new GeoBatch();
  for (let i = 0; i < 18; i++) {
    iceInside.addBox(0.13, 0.1, 0.1, iceX - 0.5 + (i % 6) * 0.2, baseY + 0.78, iceZ - 0.18 + ((i / 6) | 0) * 0.18, [0xff9a8a, 0x8fd6ff, 0xfff0b8, 0xc9f0d8][i % 4]);
  }
  group.add(iceInside.build(mats.product));
  const iceSign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.24), mats.hangSign[0]);
  iceSign.position.set(iceX, baseY + 1.16, iceZ + 0.34);
  group.add(iceSign);

  /* ================= 关东煮柜台（西窗） ================= */
  const odenZ0 = -3.9;
  const odenZ1 = -1.6;
  const odenX = STORE.x0 + 0.45;
  group.add(bx(0.62, 0.9, odenZ1 - odenZ0, mats.shelfLight, odenX, baseY + 0.45, (odenZ0 + odenZ1) / 2));
  group.add(bx(0.66, 0.05, odenZ1 - odenZ0 + 0.04, mats.metalPole, odenX, baseY + 0.92, (odenZ0 + odenZ1) / 2));
  // 锅
  group.add(bx(0.5, 0.12, odenZ1 - odenZ0 - 0.2, mats.metalPole, odenX, baseY + 1.0, (odenZ0 + odenZ1) / 2));
  const oden = new GeoBatch();
  for (let i = 0; i < 16; i++) {
    oden.addCyl(0.055, 0.055, odenX - 0.15 + (i % 2) * 0.16, baseY + 1.07, odenZ0 + 0.22 + ((i / 2) | 0) * 0.24, i % 4 === 0 ? 0xe8b04a : i % 3 === 0 ? 0xd9c9a8 : 0xcf9a5f, 7);
  }
  group.add(oden.build(mats.product));
  // 防沫玻璃罩
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, odenZ1 - odenZ0 - 0.16), mats.glass);
  guard.position.set(odenX, baseY + 1.24, (odenZ0 + odenZ1) / 2);
  guard.layers.set(1);
  transparent.add(guard);

  /* ================= 手提篮 ================= */
  const basketX = 1.35;
  const basketZ = -0.15;
  for (let i = 0; i < 7; i++) {
    group.add(bx(0.42, 0.11, 0.32, i === 6 ? mats.bandTeal : mats.shelfDark, basketX, baseY + 0.06 + i * 0.105, basketZ));
  }

  /* ================= 墙面海报 ================= */
  const posterOnEast = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), mats.poster[3]);
  posterOnEast.rotation.y = -Math.PI / 2;
  posterOnEast.position.set(STORE.x1 - 0.17, baseY + 1.75, -2.3);
  group.add(posterOnEast);
  const posterOnNorth = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.78), mats.poster[2]);
  posterOnNorth.position.set(2.35, baseY + 1.86, STORE.z0 + 0.2);
  group.add(posterOnNorth);
  const posterOnWest = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.12), mats.poster[0]);
  posterOnWest.rotation.y = Math.PI / 2;
  posterOnWest.position.set(STORE.x0 + 0.19, baseY + 1.7, -6.1);
  group.add(posterOnWest);
  // 天花板下的吊牌
  const hangCeil = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), mats.hangSign[3]);
  hangCeil.position.set(4.1, baseY + 2.42, -3.0);
  group.add(hangCeil);
  group.add(bx(0.02, 0.45, 0.02, mats.metalPole, 3.55, baseY + 2.66, -3.0));
  group.add(bx(0.02, 0.45, 0.02, mats.metalPole, 4.65, baseY + 2.66, -3.0));

  /* ================= 地面导视 ================= */
  const arrowMat = new THREE.MeshLambertMaterial({ color: 0xbfe8d8, emissive: 0x9fe0cf, emissiveIntensity: 0.35 });
  const arrow = new THREE.Group();
  const shaft = bx(0.5, 0.014, 0.09, arrowMat, 0, 0, 0);
  shaft.castShadow = false;
  arrow.add(shaft);
  const head1 = bx(0.28, 0.014, 0.09, arrowMat, 0.22, 0, 0.12);
  head1.rotation.y = 0.72;
  head1.castShadow = false;
  arrow.add(head1);
  const head2 = bx(0.28, 0.014, 0.09, arrowMat, 0.22, 0, -0.12);
  head2.rotation.y = -0.72;
  head2.castShadow = false;
  arrow.add(head2);
  arrow.position.set(3.3, baseY + 0.008, 0.02);
  group.add(arrow);

  const guide = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), mats.hangSign[3]);
  guide.rotation.x = -Math.PI / 2;
  guide.position.set(3.6, baseY + 0.006, -0.6);
  group.add(guide);

  /* ================= 地面灯光池 ================= */
  const poolMat = new THREE.MeshBasicMaterial({
    map: GLOW_TEX,
    color: 0xffd9a0,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let ix = 0; ix < 2; ix++) {
    for (let iz = 0; iz < 4; iz++) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0.55 + ix * 2.9, baseY + 0.006, -0.9 - iz * 1.8);
      pool.layers.set(1);
      transparent.add(pool);
    }
  }

  /* ================= ATM / 促销立牌 ================= */
  const atmBody = bx(0.66, 1.42, 0.52, mats.shelfLight, 6.55, baseY + 0.71, -4.55);
  group.add(atmBody);
  const atmPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.34), new THREE.MeshBasicMaterial({ color: 0xbfe0d4 }));
  atmPanel.rotation.y = -Math.PI / 2;
  atmPanel.position.set(6.2, baseY + 1.16, -4.55);
  group.add(atmPanel);
  const atmSlot = bx(0.03, 0.12, 0.34, mats.darkMetal, 6.2, baseY + 0.95, -4.55);
  group.add(atmSlot);
  const atmSign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2), mats.hangSign[3]);
  atmSign.rotation.y = -Math.PI / 2;
  atmSign.position.set(6.2, baseY + 1.5, -4.55);
  group.add(atmSign);

  // 促销地堆
  const promo = new GeoBatch();
  promo.addBox(0.7, 0.9, 0.6, 5.0, baseY + 0.45, -4.6, 0x4fb3a8);
  promo.addBox(0.66, 0.1, 0.56, 5.0, baseY + 0.95, -4.6, 0xffd166);
  group.add(promo.build(mats.product));
  const promoSign = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.4), mats.poster[0]);
  promoSign.position.set(5.0, baseY + 0.62, -4.29);
  group.add(promoSign);
  // 购物篮堆
  for (let i = 0; i < 5; i++) {
    group.add(bx(0.4, 0.1, 0.3, mats.bandTeal, 4.0, baseY + 0.05 + i * 0.1, -5.9));
  }

  const aFrame = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const panel = bx(0.6, 0.9, 0.04, mats.shelfLight, 0, 0.45, sgn * 0.12);
    panel.rotation.x = sgn * 0.2;
    aFrame.add(panel);
  }
  const aPoster = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.72), mats.poster[0]);
  aPoster.position.set(0, 0.48, 0.16);
  aPoster.rotation.x = -0.2;
  aFrame.add(aPoster);
  aFrame.position.set(1.62, baseY, 0.06);
  aFrame.rotation.y = -0.35;
  group.add(aFrame);

  /* ================= 后场杂物 ================= */
  const crates = new GeoBatch();
  for (let i = 0; i < 3; i++) {
    crates.addBox(0.5, 0.32, 0.4, 6.3, baseY + 0.18 + i * 0.34, -6.8, 0x7fb2e8);
  }
  group.add(crates.build(mats.product));
  const mop = bx(0.09, 1.1, 0.09, mats.metalPole, -0.75, baseY + 0.55, -7.4);
  group.add(mop);

  return { group, transparent };
}
