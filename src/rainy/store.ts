import * as THREE from 'three';
import { RainyMats } from './materials';
import { RainyTextures } from './textures';
import { STORE, BRAND } from './config';

export interface StoreResult {
  group: THREE.Group;
  transparent: THREE.Group;
  doorLeft: THREE.Object3D;
  doorRight: THREE.Object3D;
  fasciaMat: THREE.MeshLambertMaterial;
  bladeMat: THREE.MeshLambertMaterial;
  awningLight: THREE.Mesh;
  interiorLightPanels: THREE.Mesh[];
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
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildStore(mats: RainyMats, tex: RainyTextures): StoreResult {
  const group = new THREE.Group();
  const transparent = new THREE.Group();

  const { x0, x1, z0, z1, wallH, glassBottom, glassTop, awningY } = STORE;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;

  /* ---------- 室内地板与外墙基座 ---------- */
  const floor = bx(w, 0.16, d, mats.interiorFloor, cx, 0.04, cz);
  floor.receiveShadow = true;
  floor.castShadow = false;
  group.add(floor);

  // 外墙基座（踢脚：青绿色条带，做成四边框避免盖住室内地面）
  const skirtH = 0.26;
  const skirtY = 0.11;
  const skirtT = 0.13;
  group.add(bx(w + 0.12, skirtH, skirtT, mats.bandTeal, cx, skirtY, z1 - skirtT / 2 + 0.06));
  group.add(bx(w + 0.12, skirtH, skirtT, mats.bandTeal, cx, skirtY, z0 + skirtT / 2 - 0.06));
  group.add(bx(skirtT, skirtH, d - 0.1, mats.bandTeal, x0 - 0.06, skirtY, cz));
  group.add(bx(skirtT, skirtH, d - 0.1, mats.bandTeal, x1 + 0.06, skirtY, cz));
  const kick = bx(w + 0.14, 0.08, d + 0.14, mats.darkMetal, cx, 0.02, cz);
  kick.receiveShadow = true;
  group.add(kick);

  /* ---------- 墙体 ---------- */
  const t = 0.16;
  // 南立面：玻璃 + 上部门头
  group.add(bx(w, wallH - glassTop, t, mats.shopWall, cx, (glassTop + wallH) / 2, z1 - t / 2));
  group.add(bx(0.22, glassTop - glassBottom, t, mats.metalFrame, x0 + 0.11, (glassTop + glassBottom) / 2, z1 - t / 2));
  group.add(bx(0.22, glassTop - glassBottom, t, mats.metalFrame, x1 - 0.11, (glassTop + glassBottom) / 2, z1 - t / 2));

  // 西立面：前段玻璃，后段实墙
  const westGlassZ0 = -4.2;
  group.add(bx(t, wallH - glassTop, d, mats.shopWall, x0 + t / 2, (glassTop + wallH) / 2, cz));
  group.add(bx(t, glassTop, d - (z1 - westGlassZ0), mats.shopWall, x0 + t / 2, glassTop / 2, (z0 + westGlassZ0) / 2));
  group.add(bx(t, 0.22, z1 - westGlassZ0, mats.metalFrame, x0 + t / 2, glassBottom + 0.06, (westGlassZ0 + z1) / 2));
  group.add(bx(t, glassTop - glassBottom, 0.22, mats.metalFrame, x0 + t / 2, (glassTop + glassBottom) / 2, z1 - 0.11));

  // 北墙 / 东墙
  group.add(bx(w, wallH, t, mats.shopWall, cx, wallH / 2, z0 + t / 2));
  group.add(bx(t, wallH, d, mats.shopWall, x1 - t / 2, wallH / 2, cz));

  // 后场门（北墙内侧）
  group.add(bx(1.0, 2.1, 0.06, mats.metalFrame, 0.1, 1.05, z0 + t + 0.03));

  /* ---------- 玻璃幕墙 ---------- */
  const glassMat = mats.glass;
  const addGlass = (gw: number, gh: number, x: number, y: number, z: number, rotY = 0) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), glassMat);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.layers.set(1);
    transparent.add(g);
    return g;
  };

  const glassH = glassTop - glassBottom;
  const gy = (glassTop + glassBottom) / 2;
  // 南面玻璃分格
  addGlass(3.1, glassH, -0.3, gy, z1 - 0.06);
  addGlass(2.4, glassH, 5.75, gy, z1 - 0.06);
  // 西面玻璃分格
  addGlass(2.3, glassH, x0 + 0.06, gy, -0.55, Math.PI / 2);
  addGlass(2.3, glassH, x0 + 0.06, gy, -2.95, Math.PI / 2);

  // 竖向窗框
  const mullionXs = [0.95, 2.19, 4.41, 5.6];
  mullionXs.forEach((mx) => {
    group.add(bx(0.075, glassH, 0.1, mats.metalFrame, mx, gy, z1 - 0.07));
  });
  // 横档
  group.add(bx(w - 0.44, 0.055, 0.09, mats.metalFrame, cx, 2.56, z1 - 0.07));
  const westMullZ = [-1.7, -2.75, -3.8];
  westMullZ.forEach((mz) => {
    group.add(bx(0.1, glassH, 0.075, mats.metalFrame, x0 + 0.07, gy, mz));
  });
  group.add(bx(0.09, 0.055, z1 - westGlassZ0 - 0.2, mats.metalFrame, x0 + 0.07, 2.56, (westGlassZ0 + z1) / 2));

  /* ---------- 自动门 ---------- */
  const doorW = (STORE.doorX1 - STORE.doorX0) / 2;
  const doorH = 2.42;
  const mkDoor = () => {
    const frame = new THREE.Group();
    const stile = 0.05;
    const rail = 0.07;
    const glassH = doorH - rail * 2;
    const glassW = doorW - stile * 2 - 0.02;
    frame.add(bx(stile, doorH, 0.05, mats.metalFrame, -doorW / 2 + stile / 2, doorH / 2 + 0.12, 0));
    frame.add(bx(stile, doorH, 0.05, mats.metalFrame, doorW / 2 - stile / 2, doorH / 2 + 0.12, 0));
    frame.add(bx(doorW, rail, 0.05, mats.metalFrame, 0, doorH + 0.12 - rail / 2, 0));
    frame.add(bx(doorW, rail * 1.6, 0.05, mats.metalFrame, 0, 0.12 + (rail * 1.6) / 2, 0));
    // 把手
    frame.add(bx(0.035, 0.9, 0.05, mats.metalPole, doorW / 2 - 0.12, 1.05, 0.055));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(glassW, glassH), glassMat);
    pane.position.set(0, 0.12 + rail * 1.6 + glassH / 2, 0.01);
    pane.layers.set(1);
    frame.add(pane);
    return frame;
  };
  const doorLeft = mkDoor();
  doorLeft.position.set(STORE.doorX0 + doorW / 2, 0, z1 - 0.09);
  const doorRight = mkDoor();
  doorRight.position.set(STORE.doorX1 - doorW / 2, 0, z1 - 0.18);
  group.add(doorLeft, doorRight);

  // 门头与地面传感器罩
  group.add(bx(doorW * 2 + 0.3, 0.18, 0.24, mats.metalFrame, (STORE.doorX0 + STORE.doorX1) / 2, 2.62, z1 - 0.08));
  group.add(bx(0.34, 0.1, 0.14, mats.darkMetal, (STORE.doorX0 + STORE.doorX1) / 2, 2.78, z1 - 0.02));
  // 门轨
  group.add(bx(doorW * 2 + 0.1, 0.03, 0.1, mats.darkMetal, (STORE.doorX0 + STORE.doorX1) / 2, 0.12, z1 - 0.14));
  // 地垫
  const mat1 = bx(1.9, 0.02, 0.62, mats.matEntrance, (STORE.doorX0 + STORE.doorX1) / 2, 0.02, 1.02);
  mat1.castShadow = false;
  group.add(mat1);

  /* ---------- 雨棚 ---------- */
  const awW = w + 0.3;
  const awD = STORE.awningDepth;
  const awning = bx(awW, 0.1, awD, mats.bandTeal, cx, awningY, z1 + awD / 2 - 0.05);
  awning.castShadow = true;
  group.add(awning);
  const awFront = bx(awW, 0.14, 0.06, mats.bandTeal, cx, awningY - 0.05, z1 + awD - 0.06);
  group.add(awFront);
  // 雨棚下方的整片反光灯板
  const lightStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(awW - 0.24, awD - 0.16),
    new THREE.MeshBasicMaterial({ color: 0xf0d4a6, side: THREE.DoubleSide })
  );
  lightStrip.rotation.x = Math.PI / 2;
  lightStrip.position.set(cx, awningY - 0.062, z1 + awD / 2 - 0.04);
  group.add(lightStrip);
  // 灯带里的暖光灯管
  for (let i = 0; i < 4; i++) {
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.04, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xfff2cf })
    );
    tube.position.set(cx - 2.95 + i * 1.97, awningY - 0.08, z1 + awD - 0.22);
    group.add(tube);
  }
  // 雨棚前沿的暖光灯条
  const edgeStrip = new THREE.Mesh(
    new THREE.BoxGeometry(awW - 0.2, 0.035, 0.035),
    new THREE.MeshBasicMaterial({ color: 0xffe9bd })
  );
  edgeStrip.position.set(cx, awningY - 0.1, z1 + awD - 0.07);
  group.add(edgeStrip);
  const awningLight = lightStrip;
  // 拉杆
  for (const px of [x0 + 0.6, x1 - 0.6]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.32, 6), mats.metalPole);
    rod.position.set(px, awningY + 0.42, z1 + 0.5);
    rod.rotation.x = -0.62;
    group.add(rod);
  }

  /* ---------- 招牌 ---------- */
  // 门头灯箱
  const fasciaPanel = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, 0.72), mats.fascia);
  fasciaPanel.position.set(cx, 3.04, z1 + 0.085);
  group.add(fasciaPanel);
  const fasciaBox = bx(w, 0.86, 0.16, mats.darkMetal, cx, 3.04, z1 + 0.0);
  group.add(fasciaBox);
  const fasciaCap = bx(w + 0.16, 0.06, 0.26, mats.metalPole, cx, 3.49, z1 + 0.04);
  group.add(fasciaCap);
  // 招牌上下沿的薄荷色灯条
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.1, 0.035),
    new THREE.MeshBasicMaterial({ color: 0xd8fff2 })
  );
  strip.position.set(cx, 3.415, z1 + 0.087);
  group.add(strip);

  // 侧挂竖招牌（西墙外角）
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.72, 0.66), mats.darkMetal);
  blade.position.set(x0 - 0.14, 2.5, z1 - 0.42);
  group.add(blade);
  const bladeFace = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 2.72), mats.blade);
  bladeFace.rotation.y = -Math.PI / 2;
  bladeFace.position.set(x0 - 0.2, 2.5, z1 - 0.42);
  group.add(bladeFace);
  const bladeFace2 = bladeFace.clone();
  bladeFace2.rotation.y = Math.PI / 2;
  bladeFace2.position.x = x0 - 0.085;
  group.add(bladeFace2);
  // 支架
  const brk1 = bx(0.06, 0.06, 0.5, mats.metalPole, x0 - 0.06, 3.78, z1 - 0.3);
  const brk2 = bx(0.06, 0.06, 0.5, mats.metalPole, x0 - 0.06, 1.24, z1 - 0.3);
  group.add(brk1, brk2);

  // 西墙细节：落水管 / 配电箱 / 壁灯 / 通风百叶
  const downPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.3, 7), mats.metalPole);
  downPipe.position.set(x0 - 0.07, 1.65, z0 + 0.5);
  group.add(downPipe);
  group.add(bx(0.14, 0.12, 0.14, mats.darkMetal, x0 - 0.07, 3.32, z0 + 0.5));
  const svcBox = bx(0.14, 0.55, 0.42, mats.metalPole, x0 - 0.06, 1.85, -5.2);
  group.add(svcBox);
  group.add(bx(0.16, 0.05, 0.46, mats.darkMetal, x0 - 0.06, 2.14, -5.2));
  // 壁灯
  group.add(bx(0.2, 0.05, 0.06, mats.darkMetal, x0 - 0.14, 2.42, -6.4));
  const wallLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.13, 8), mats.darkMetal);
  wallLamp.position.set(x0 - 0.28, 2.35, -6.4);
  group.add(wallLamp);
  const wallBulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a8 }));
  wallBulb.position.set(x0 - 0.28, 2.28, -6.4);
  group.add(wallBulb);
  // 通风格栅
  for (let i = 0; i < 5; i++) {
    group.add(bx(0.05, 0.03, 0.62, mats.darkMetal, x0 - 0.05, 1.15 + i * 0.07, -7.0));
  }

  // 西墙 24H 小灯箱
  const smallGlow = new THREE.MeshLambertMaterial({ color: 0xe6fff8, emissive: 0x9fe8d8, emissiveIntensity: 0.62 });
  const smallBox = bx(0.08, 0.46, 1.45, smallGlow, x0 - 0.05, 3.12, -2.4);
  group.add(smallBox);
  group.add(bx(0.05, 0.54, 1.53, mats.darkMetal, x0 - 0.02, 3.12, -2.4));

  /* ---------- 玻璃上的海报与贴纸 ---------- */
  const posterA = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.04), mats.poster[0]);
  posterA.position.set(5.62, 1.62, z1 - 0.045);
  group.add(posterA);
  const posterB = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.04), mats.poster[1]);
  posterB.position.set(0.42, 1.62, z1 - 0.045);
  group.add(posterB);
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), mats.windowDecal);
  decal.position.set(4.95, 1.22, z1 - 0.04);
  group.add(decal);
  // 西面玻璃上的海报
  const posterC = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.06), mats.poster[2]);
  posterC.rotation.y = Math.PI / 2;
  posterC.position.set(x0 + 0.05, 1.6, -1.5);
  group.add(posterC);

  /* ---------- 屋顶 ---------- */
  const roof = bx(w + 0.12, 0.16, d + 0.12, mats.roofDeck, cx, wallH + 0.08, cz);
  roof.receiveShadow = true;
  group.add(roof);
  // 女儿墙
  const pw = 0.14;
  group.add(bx(w + 0.3, 0.34, pw, mats.shopWallWarm, cx, wallH + 0.3, z1 + 0.06));
  group.add(bx(w + 0.3, 0.34, pw, mats.shopWallWarm, cx, wallH + 0.3, z0 - 0.06));
  group.add(bx(pw, 0.34, d + 0.3, mats.shopWallWarm, x0 - 0.06, wallH + 0.3, cz));
  group.add(bx(pw, 0.34, d + 0.3, mats.shopWallWarm, x1 + 0.06, wallH + 0.3, cz));
  group.add(bx(w + 0.36, 0.05, pw + 0.04, mats.bandTeal, cx, wallH + 0.48, z1 + 0.06));
  group.add(bx(w + 0.36, 0.05, pw + 0.04, mats.bandTeal, cx, wallH + 0.48, z0 - 0.06));
  group.add(bx(pw + 0.04, 0.05, d + 0.36, mats.bandTeal, x0 - 0.06, wallH + 0.48, cz));
  group.add(bx(pw + 0.04, 0.05, d + 0.36, mats.bandTeal, x1 + 0.06, wallH + 0.48, cz));

  // 屋顶空调与通风管
  const ac1 = bx(1.25, 0.72, 0.82, mats.metalPole, 1.2, wallH + 0.52, -5.6);
  group.add(ac1);
  const ac1Top = bx(1.3, 0.06, 0.86, mats.metalPole, 1.2, wallH + 0.9, -5.6);
  group.add(ac1Top);
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 14), mats.darkMetal);
  fan.position.set(1.2, wallH + 0.83, -5.6);
  group.add(fan);
  const ac2 = bx(0.95, 0.6, 0.7, mats.metalPole, 4.4, wallH + 0.46, -6.2);
  group.add(ac2);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 10), mats.metalPole);
  vent.position.set(5.9, wallH + 0.72, -4.6);
  vent.rotation.z = 0.1;
  group.add(vent);
  const ventCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.18, 10), mats.darkMetal);
  ventCap.position.set(5.96, wallH + 1.28, -4.6);
  group.add(ventCap);
  // 小天线
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 5), mats.metalPole);
  ant.position.set(6.4, wallH + 1.1, -2.2);
  group.add(ant);
  const antBar1 = bx(0.7, 0.02, 0.02, mats.metalPole, 6.4, wallH + 1.72, -2.2);
  const antBar2 = bx(0.02, 0.02, 0.7, mats.metalPole, 6.4, wallH + 1.56, -2.2);
  group.add(antBar1, antBar2);

  // 屋顶水箱与检修口
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.9, 12), mats.metalPole);
  tank.position.set(6.0, wallH + 0.61, -6.9);
  group.add(tank);
  const tankTop = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.1, 12), mats.darkMetal);
  tankTop.position.set(6.0, wallH + 1.11, -6.9);
  group.add(tankTop);
  for (const [tx, tz] of [[5.6, -7.2], [6.4, -7.2], [5.6, -6.6], [6.4, -6.6]]) {
    group.add(bx(0.08, 0.3, 0.08, mats.metalPole, tx, wallH + 0.2, tz));
  }
  const hatch = bx(0.9, 0.12, 0.9, mats.metalPole, 2.9, wallH + 0.17, -2.2);
  group.add(hatch);
  const hatchRim = bx(1.0, 0.06, 1.0, mats.darkMetal, 2.9, wallH + 0.1, -2.2);
  group.add(hatchRim);
  // 屋面走道
  for (let i = 0; i < 6; i++) {
    group.add(bx(0.6, 0.03, 0.6, mats.darkMetal, 0.2 + i * 0.72, wallH + 0.18, -7.4));
  }
  // 天线杆
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 6), mats.metalPole);
  mast.position.set(0.6, wallH + 1.1, -7.2);
  group.add(mast);
  for (const [by, bw] of [[wallH + 2.0, 0.9], [wallH + 1.7, 0.65]]) {
    group.add(bx(bw, 0.025, 0.025, mats.metalPole, 0.6, by, -7.2));
    group.add(bx(0.025, 0.025, bw, mats.metalPole, 0.6, by - 0.12, -7.2));
  }

  /* ---------- 室内天花与灯带 ---------- */
  const ceil = bx(w - 0.1, 0.08, d - 0.1, mats.interiorWall, cx, STORE.ceilY, cz);
  ceil.castShadow = false;
  group.add(ceil);
  const interiorLightPanels: THREE.Mesh[] = [];
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xffeec9 });
  for (let ix = 0; ix < 2; ix++) {
    for (let iz = 0; iz < 4; iz++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), panelMat);
      p.rotation.x = Math.PI / 2;
      p.position.set(0.55 + ix * 2.9, STORE.ceilY - 0.055, -0.9 - iz * 1.8);
      group.add(p);
      interiorLightPanels.push(p);
      // 灯槽外壳
      const shell = bx(2.26, 0.06, 1.2, mats.shelfLight, p.position.x, STORE.ceilY - 0.04, p.position.z);
      shell.castShadow = false;
      group.add(shell);
    }
  }

  return {
    group,
    transparent,
    doorLeft,
    doorRight,
    fasciaMat: mats.fascia,
    bladeMat: mats.blade,
    awningLight,
    interiorLightPanels,
  };
}
