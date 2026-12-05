/* 最后一节车厢 · 维多利亚小站、站台、时钟与候车人 */
import * as THREE from 'three';
import { MAT, FY } from './materials.js';
import { clockFaceTexture, signTexture } from './textures.js';
import {
  warmPaneMaterial,
  makeGlowSprite,
  addWindow,
  addDoor,
  addLantern,
  addBench,
  addLuggage,
  addGhost,
  addCat,
  addCobweb,
  addStoneWall,
  makeWreath,
} from './props.js';
import { addGableRoof } from './roof.js';
import { createCarvedPumpkin } from './pumpkins.js';
import { makeCanvas, makeRng, damp, smoothstep, glowTexture } from './utils.js';

const TAU = Math.PI * 2;

const stationRng = makeRng(808);

function footprintTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const rng = makeRng(91);
  const glow = (x, y, rx, ry, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry) * 1.8);
    g.addColorStop(0, `rgba(212,235,226,${a})`);
    g.addColorStop(0.5, `rgba(180,215,210,${a * 0.5})`);
    g.addColorStop(1, 'rgba(180,215,210,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 1.8, ry * 1.8, 0, 0, TAU);
    ctx.fill();
  };
  for (let i = 0; i < 4; i++) {
    const x = 74 + i * 36;
    const y = 200 - i * 42;
    // 左脚印
    ctx.save();
    ctx.translate(x - 10, y);
    ctx.rotate(-0.18);
    glow(0, 0, 7, 13, 0.85);
    glow(0, -16, 5, 6, 0.7);
    ctx.restore();
    // 右脚印
    ctx.save();
    ctx.translate(x + 12, y - 8);
    ctx.rotate(0.22);
    glow(0, 0, 7, 13, 0.75);
    glow(0, -16, 5, 6, 0.6);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaitingFigure() {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x1c1820,
    roughness: 0.92,
    envMapIntensity: 0.18,
  });
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.092, 0.23, 10, 1), coatMat);
  coat.position.y = 0.15;
  coat.castShadow = true;
  g.add(coat);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 7), coatMat);
  shoulders.position.y = 0.255;
  shoulders.scale.set(1.0, 0.55, 0.78);
  g.add(shoulders);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.03, 7), MAT.skinPale);
  neck.position.y = 0.29;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), MAT.skinPale);
  head.position.y = 0.33;
  head.scale.set(0.88, 1.05, 0.92);
  g.add(head);
  // 帽子
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.012, 14), coatMat);
  brim.position.y = 0.365;
  g.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.075, 12), coatMat);
  crown.position.y = 0.405;
  g.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.014, 12), MAT.oxbloodDeep);
  band.position.y = 0.382;
  g.add(band);
  // 围巾
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.013, 5, 12), MAT.oxblood);
  scarf.position.y = 0.295;
  scarf.rotation.x = Math.PI / 2;
  scarf.scale.set(1, 1, 0.7);
  g.add(scarf);
  // 手臂
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.19, 6), coatMat);
    arm.position.set(sx * 0.062, 0.185, 0.0);
    arm.rotation.z = sx * 0.12;
    g.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), MAT.skinPale);
    hand.position.set(sx * 0.074, 0.09, 0.01);
    g.add(hand);
  }
  // 腿与鞋
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.11, 6), coatMat);
    leg.position.set(sx * 0.026, 0.045, 0);
    g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 0.06), MAT.darkCloth);
    shoe.position.set(sx * 0.026, 0.008, 0.015);
    g.add(shoe);
  }
  // 手提箱
  const caseGroup = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.045), MAT.wood);
  box.position.y = 0.037;
  caseGroup.add(box);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 4, 8, Math.PI), MAT.brassAged);
  handle.position.y = 0.08;
  handle.rotation.x = Math.PI / 2;
  caseGroup.add(handle);
  caseGroup.position.set(0.115, 0, 0.02);
  g.add(caseGroup);
  // 面部微光
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.043, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xb99a7e, roughness: 0.8, emissive: 0x171008, emissiveIntensity: 0.15 })
  );
  face.position.set(0, 0.33, 0.006);
  face.scale.set(0.82, 0.95, 0.86);
  g.add(face);
  // 遮住下半张脸的羊毛围巾
  const muffler = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 5, 12), MAT.oxblood);
  muffler.position.set(0, 0.3, 0.008);
  muffler.rotation.x = Math.PI / 2;
  g.add(muffler);
  const collar = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.06, 8, 1, true), MAT.oxbloodDeep);
  collar.position.set(0, 0.275, 0);
  g.add(collar);

  g.userData.baseY = 0;
  return g;
}

export function createStation(scene, opts = {}) {
  const group = new THREE.Group();
  group.name = 'station';
  scene.add(group);

  const platformY = 0.3;
  const bx = -6.48;
  const bz = 0.72;

  // ---- 站台 ----
  const platform = new THREE.Group();
  const platformMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 2.55), MAT.stoneCold);
  platformMesh.position.set(-5.72, 0.18, bz);
  platformMesh.castShadow = true;
  platformMesh.receiveShadow = true;
  platform.add(platformMesh);
  const pave = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.025, 2.5), MAT.stone);
  pave.position.set(-5.72, 0.3, bz);
  pave.receiveShadow = true;
  platform.add(pave);
  // 月台边缘的暖色安全线
  const edgeLine = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.004, 2.5), MAT.parchment || MAT.wax);
  edgeLine.position.set(-5.48, 0.315, bz);
  platform.add(edgeLine);
  // 南端台阶
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.16), MAT.stoneCold);
    step.position.set(-5.72, 0.24 - i * 0.08, bz + 1.3 + i * 0.15);
    step.receiveShadow = true;
    platform.add(step);
  }
  group.add(platform);

  // ---- 站房主体 ----
  const bodyH = 1.32;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, bodyH, 2.05), MAT.plasterRose);
  body.position.set(bx, 0.14 + bodyH / 2, bz);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.2, 2.1), MAT.stone);
  foundation.position.set(bx, 0.1, bz);
  group.add(foundation);
  // 木构架
  const frameMat = MAT.wood;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, bodyH, 0.05), frameMat);
      post.position.set(bx + sx * 0.585, 0.14 + bodyH / 2, bz + sz * 1.0);
      group.add(post);
    }
  }
  for (const sz of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.045), frameMat);
    beam.position.set(bx, 0.28, bz + sz * 1.0);
    group.add(beam);
  }
  // 东侧水平木梁
  for (const yy of [0.33, 1.36]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 2.05), frameMat);
    beam.position.set(bx + 0.59, yy, bz);
    group.add(beam);
  }
  // 墙面细木条
  for (let i = 0; i < 5; i++) {
    const z = bz - 0.8 + i * 0.4;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.02, 0.04), frameMat);
    post.position.set(bx + 0.594, 0.85, z);
    group.add(post);
  }

  // ---- 屋顶 ----
  addGableRoof(group, {
    x: bx,
    y: 0.14 + bodyH,
    z: bz,
    width: 1.32,
    depth: 2.2,
    rise: 0.56,
    overhang: 0.16,
    ridge: 'x',
    material: MAT.slate,
    rows: 7,
    gableMaterial: MAT.plasterRose,
  });
  // 屋顶两端小饰件
  for (const sx of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.11, 4), MAT.brassAged);
    finial.position.set(bx + sx * 0.78, 0.14 + bodyH + 0.58, bz);
    group.add(finial);
  }

  // ---- 售票窗 ----
  const ticket = addWindow(group, {
    x: bx + 0.595,
    y: 0.95,
    z: bz - 0.32,
    w: 0.46,
    h: 0.32,
    lit: true,
    strength: 1.3,
    orientation: Math.PI / 2,
    sill: true,
  });
  const ticketGlow = makeGlowSprite(0xffc27a, 0.42, 0.15);
  ticketGlow.position.set(bx + 0.7, 0.95, bz - 0.32);
  group.add(ticketGlow);
  // 时刻表与告示
  const timetableTex = (() => {
    const { canvas, ctx } = makeCanvas(256, 320);
    ctx.fillStyle = '#d8c9aa';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#3a2a1c';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 236, 300);
    ctx.fillStyle = '#3a2a1c';
    ctx.textAlign = 'center';
    ctx.font = '600 27px Georgia, serif';
    ctx.fillText('ALL HALLOWS', 128, 52);
    ctx.font = 'italic 17px Georgia, serif';
    ctx.fillText('RAILWAY TIMETABLE', 128, 78);
    ctx.strokeStyle = 'rgba(58,42,28,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(30, 110 + i * 30);
      ctx.lineTo(226, 110 + i * 30);
      ctx.stroke();
    }
    ctx.font = '15px Georgia, serif';
    for (let i = 0; i < 5; i++) {
      ctx.fillText(['11:59', '12:00', '12:00', '—', '00:00'][i], 128, 132 + i * 30);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const timetable = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.3),
    new THREE.MeshStandardMaterial({ map: timetableTex, roughness: 0.9 })
  );
  timetable.position.set(bx + 0.596, 0.72, bz + 0.17);
  timetable.rotation.y = Math.PI / 2;
  group.add(timetable);
  // 售票窗下的花箱
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.38), MAT.wood);
  box.position.set(bx + 0.66, 0.74, bz - 0.32);
  group.add(box);
  const boxLeafMat = new THREE.MeshStandardMaterial({ color: 0x8a4a24, roughness: 0.85 });
  for (let i = 0; i < 10; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.03, 4, 3), i % 4 === 0 ? MAT.moss : boxLeafMat);
    leaf.position.set(bx + 0.66 + (stationRng() - 0.5) * 0.05, 0.8 + stationRng() * 0.04, bz - 0.5 + i * 0.035);
    leaf.scale.set(1.2, 0.6, 0.9);
    group.add(leaf);
  }
  // 售票员剪影
  const clerk = new THREE.Group();
  const clerkHead = new THREE.Mesh(new THREE.SphereGeometry(0.033, 8, 7), MAT.darkCloth);
  clerkHead.position.y = 0.08;
  clerk.add(clerkHead);
  const clerkBody = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 8), MAT.darkCloth);
  clerkBody.position.y = -0.02;
  clerk.add(clerkBody);
  clerk.position.set(bx + 0.62, 0.95, bz - 0.32);
  clerk.rotation.y = Math.PI / 2;
  group.add(clerk);

  // ---- 门 ----
  addDoor(group, {
    x: bx + 0.595,
    y: 0.3,
    z: bz + 0.62,
    w: 0.34,
    h: 0.62,
    orientation: Math.PI / 2,
    canopy: true,
    steps: 0,
    wreath: true,
  });

  // ---- 站房钟 ----
  const clockGroup = new THREE.Group();
  clockGroup.position.set(bx + 0.78, 1.78, bz);
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 24), MAT.brassAged);
  clockRim.rotation.z = Math.PI / 2;
  clockGroup.add(clockRim);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.155, 28),
    new THREE.MeshStandardMaterial({ map: clockFaceTexture(), color: 0x9a8a6c, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.3 })
  );
  clockFace.position.set(0.02, 0, 0);
  clockFace.rotation.y = Math.PI / 2;
  clockGroup.add(clockFace);
  const clockBracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.025), MAT.iron);
  clockBracket.position.set(-0.17, 0.12, 0);
  clockGroup.add(clockBracket);
  group.add(clockGroup);

  // ---- 扇形檐篷 ----
  const canopy = new THREE.Group();
  const cw = 0.5;
  const cl = 1.95;
  const cpos = [];
  const cuv = [];
  const cidx = [];
  const segX = 10;
  const segZ = 6;
  for (let i = 0; i <= segX; i++) {
    const t = i / segX;
    const x = t * cw;
    const y = 1.3 - 0.11 * Math.pow(t, 1.5);
    for (let j = 0; j <= segZ; j++) {
      const z = -cl / 2 + (j / segZ) * cl;
      cpos.push(x, y, z);
      cuv.push(t * 2, (j / segZ) * 2);
    }
  }
  for (let i = 0; i < segX; i++) {
    for (let j = 0; j < segZ; j++) {
      const a = i * (segZ + 1) + j;
      const b = a + segZ + 1;
      cidx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const cgeo = new THREE.BufferGeometry();
  cgeo.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3));
  cgeo.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2));
  cgeo.setIndex(cidx);
  cgeo.computeVertexNormals();
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x3c4434,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.05,
    side: THREE.DoubleSide,
  });
  canopyMat.side = THREE.DoubleSide;
  const canopyMesh = new THREE.Mesh(cgeo, canopyMat);
  canopyMesh.position.set(bx + 0.59, 0.14, bz);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  canopy.add(canopyMesh);
  // 底部木色
  const soffit = new THREE.Mesh(
    new THREE.PlaneGeometry(cw, cl),
    new THREE.MeshStandardMaterial({ color: 0x6f5136, roughness: 0.85, side: THREE.DoubleSide })
  );
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(bx + 0.59 + cw / 2, 1.16, bz);
  canopy.add(soffit);
  // 支撑铁柱
  for (const cz of [bz - 0.95, bz + 0.95]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 1.05, 6), MAT.iron);
    col.position.set(-5.44, 0.3 + 0.5, cz);
    col.castShadow = true;
    canopy.add(col);
    for (const ry of [0.45, 0.75]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 4, 8), MAT.brassAged);
      ring.position.set(-5.44, 0.3 + ry, cz);
      ring.rotation.x = Math.PI / 2;
      canopy.add(ring);
    }
    // 顶部斜撑
    const bracePts = [
      new THREE.Vector3(-5.44, 1.34, cz),
      new THREE.Vector3(-5.24, 1.36, cz),
      new THREE.Vector3(-4.94, 1.42, cz),
    ];
    const brace = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bracePts), 8, 0.009, 4, false),
      MAT.iron
    );
    canopy.add(brace);
  }
  // 扇形檐口
  const scallopShape = new THREE.Shape();
  scallopShape.moveTo(-0.055, 0);
  scallopShape.quadraticCurveTo(0, -0.07, 0.055, 0);
  scallopShape.lineTo(0.055, 0.05);
  scallopShape.lineTo(-0.055, 0.05);
  scallopShape.closePath();
  const scallopGeo = new THREE.ShapeGeometry(scallopShape);
  const scallopMat = canopyMat;
  const nScallop = 20;
  for (let i = 0; i < nScallop; i++) {
    const z = -cl / 2 + (i / (nScallop - 1)) * cl;
    const sc = new THREE.Mesh(scallopGeo, scallopMat);
    sc.position.set(bx + 0.59 + cw, 1.19, bz + z);
    sc.rotation.y = Math.PI / 2;
    canopy.add(sc);
  }
  // 檐篷下的花环与吊灯
  const garlandPts = [];
  for (let i = 0; i <= 18; i++) {
    const z = -1.0 + (i / 18) * 2.0;
    garlandPts.push(new THREE.Vector3(bx + 0.59 + cw - 0.02, 1.22, bz + z));
  }
  const garlandCurve = new THREE.CatmullRomCurve3(garlandPts);
  const garland = new THREE.Mesh(
    new THREE.TubeGeometry(garlandCurve, 40, 0.012, 5, false),
    new THREE.MeshStandardMaterial({ color: 0x3d4a2e, roughness: 0.9 })
  );
  canopy.add(garland);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x9a5628, roughness: 0.8 });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0x5a1a1a, roughness: 0.7 });
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const p = garlandCurve.getPoint(t);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.025, 4, 3), i % 5 === 0 ? berryMat : leafMat);
    leaf.position.set(p.x + (stationRng() - 0.5) * 0.06, p.y - 0.02 - stationRng() * 0.05, p.z + (stationRng() - 0.5) * 0.03);
    leaf.scale.set(1.3, 0.55, 0.7);
    canopy.add(leaf);
  }
  const hangingLanterns = [];
  for (let i = 0; i < 3; i++) {
    const lz = bz - 0.75 + i * 0.75;
    const lantern = addLantern(canopy, {
      x: bx + 0.59 + 0.55,
      y: 1.02,
      z: lz,
      scale: 0.8,
      hanging: true,
      light: false,
    });
    hangingLanterns.push(lantern.group);
  }
  for (let i = 0; i < 4; i++) {
    const z = bz - 0.9 + i * 0.6;
    const ribPts = [
      new THREE.Vector3(bx + 0.59, 1.31, z),
      new THREE.Vector3(bx + 0.59 + cw * 0.5, 1.27, z),
      new THREE.Vector3(bx + 0.59 + cw, 1.18, z),
    ];
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 8, 0.009, 4, false), MAT.iron);
    canopy.add(rib);
  }
  group.add(canopy);

  // ---- 站名牌 ----
  const signTex = signTexture(['ALL HALLOWS'], {
    width: 512,
    height: 160,
    bg: '#1b2620',
    color: '#ead9b4',
    fontSize: 56,
    letterSpacing: 8,
    border: 'rgba(190,160,100,0.45)',
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.225),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8, side: THREE.DoubleSide })
  );
  sign.position.set(bx + 0.59 + cw - 0.04, 1.09, bz + 0.02);
  sign.rotation.y = Math.PI / 2;
  group.add(sign);
  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.225), MAT.wood);
  signBack.position.set(bx + 0.59 + cw - 0.045, 1.09, bz + 0.02);
  signBack.rotation.y = -Math.PI / 2;
  group.add(signBack);
  // 两个小吊环
  for (const dz of [-0.3, 0.3]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 4, 8), MAT.brassAged);
    ring.position.set(bx + 0.59 + cw - 0.04, 1.22, bz + 0.02 + dz);
    ring.rotation.y = Math.PI / 2;
    group.add(ring);
  }

  // ---- 站台灯 ----
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-5.72, platformY, 1.28);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 10), MAT.iron);
  base.position.y = 0.025;
  lampGroup.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 1.4, 8), MAT.iron);
  post.position.y = 0.73;
  post.castShadow = true;
  lampGroup.add(post);
  for (const yy of [0.4, 1.1]) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 4, 10), MAT.brassAged);
    collar.position.y = yy;
    collar.rotation.x = Math.PI / 2;
    lampGroup.add(collar);
  }
  const armPts = [
    new THREE.Vector3(0, 1.42, 0),
    new THREE.Vector3(0.08, 1.52, 0),
    new THREE.Vector3(0.2, 1.54, 0),
  ];
  const arm = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 10, 0.012, 5, false),
    MAT.iron
  );
  lampGroup.add(arm);
  const lamp = addLantern(lampGroup, {
    x: 0.24,
    y: 1.36,
    z: 0,
    scale: 1.35,
    hanging: false,
    light: false,
    color: 0xffb264,
  });
  // 灯笼外罩与铁艺顶
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 8), MAT.iron);
  lampCap.position.set(0.24, 1.5, 0);
  lampGroup.add(lampCap);
  const lampTop = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), MAT.brassAged);
  lampTop.position.set(0.24, 1.57, 0);
  lampGroup.add(lampTop);
  const lampGlow = makeGlowSprite(0xffbe78, 0.9, 0.24);
  lampGlow.position.set(0.24, 1.38, 0);
  lampGroup.add(lampGlow);
  const lampPool = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.9),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(glowTexture(128, '255,180,100')),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  lampPool.rotation.x = -Math.PI / 2;
  lampPool.position.set(0.24, 0.014, 0);
  lampGroup.add(lampPool);
  lampGroup.userData.noMerge = true;
  group.add(lampGroup);

  const lampLight = new THREE.PointLight(0xffb264, 3.4, 4.0, 2);
  lampLight.position.set(-5.48, 1.66, 1.28);
  scene.add(lampLight);
  const ticketLight = new THREE.PointLight(0xffc784, 1.5, 1.7, 2);
  ticketLight.position.set(-6.0, 1.0, 0.4);
  scene.add(ticketLight);
  const canopyLight = new THREE.PointLight(0xffbd7a, 1.4, 2.4, 2);
  canopyLight.position.set(-5.35, 1.05, 0.55);
  scene.add(canopyLight);

  // 灯的可点击碰撞体
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.set(-5.48, 1.68, 1.28);
  hit.userData.pick = 'station-lamp';
  scene.add(hit);

  // ---- 长椅、行李、猫、小南瓜 ----
  addBench(group, -5.62, platformY, bz - 0.55, Math.PI / 2, 0.95);
  addBench(group, -5.62, platformY, bz + 1.78, Math.PI / 2, 0.95);
  addLuggage(group, -5.62, platformY, bz + 0.65, 0.2);
  addCat(group, -5.47, platformY, 2.02, Math.PI * 0.85, 0.95);
  const p1 = createCarvedPumpkin(0.1, 'grin', 51, 0.5);
  p1.group.position.set(-5.55, platformY + 0.004, bz - 1.02);
  p1.group.rotation.y = Math.PI / 2;
  group.add(p1.group);
  const p2 = createCarvedPumpkin(0.085, 'cat', 63, 0.5);
  p2.group.position.set(-5.42, platformY + 0.004, bz + 1.32);
  p2.group.rotation.y = Math.PI / 2.4;
  group.add(p2.group);

  // ---- 檐篷下的小幽灵 ----
  const ghosts = [];
  for (let i = 0; i < 3; i++) {
    const ghost = addGhost(canopy, {
      x: bx + 0.59 + 0.66,
      y: 1.14,
      z: bz - 0.7 + i * 0.7,
      scale: 0.95,
      phase: i * 1.7,
    });
    ghost.userData.noMerge = true;
    ghosts.push(ghost);
  }

  // ---- 蛛网 ----
  addCobweb(group, { x: bx + 0.6, y: 1.24, z: bz - 0.96, size: 0.28, rotationY: Math.PI / 2, opacity: 0.17 });
  addCobweb(group, { x: bx + 0.6, y: 1.24, z: bz + 0.96, size: 0.24, rotationY: -Math.PI / 2, opacity: 0.14 });

  // ---- 幽灵脚印 ----
  const footMat = new THREE.MeshBasicMaterial({
    map: footprintTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const footprints = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.6), footMat);
  footprints.rotation.x = -Math.PI / 2;
  footprints.position.set(-5.66, platformY + 0.017, bz + 0.42);
  group.add(footprints);

  // ---- 候车人 ----
  const waiting = createWaitingFigure();
  waiting.position.set(-5.78, platformY, 1.18);
  waiting.userData.noMerge = true;
  waiting.rotation.y = Math.PI / 2 + 0.18;
  waiting.scale.setScalar(1.22);
  group.add(waiting);

  // ---- 小道具：牛奶罐、木箱 ----
  const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.16, 10), MAT.ironSoft);
  milk.position.set(-5.7, platformY + 0.08, bz - 1.12);
  group.add(milk);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.2), MAT.wood);
  crate.position.set(-5.78, platformY + 0.07, bz + 1.55);
  crate.rotation.y = 0.2;
  group.add(crate);

  // ---- 状态 ----
  const state = {
    storyLamp: 1,
    userLamp: 1,
    lampLevel: 1,
    footTimer: 0,
    footTarget: 0,
    turnTarget: Math.PI / 2 + 0.18,
    turnCurrent: Math.PI / 2 + 0.18,
    visible: true,
    figureScale: 1,
    figureTarget: 1,
    figureHide: false,
  };

  const lampGlassMat = lamp.glassMat;
  const api = {
    group,
    pickables: [hit],
    waiting,
    lampLight,
    ticketLight,
    footprints,
    lampGlassMat: lamp.glassMat,
    lampGlow,
    hangingLanterns,
    ghosts,
    state,
    setFigureVisible(visible) {
      if (visible === state.visible) return;
      state.visible = visible;
      if (visible) {
        waiting.visible = true;
        state.figureScale = 0.12;
        state.figureTarget = 1;
        state.figureHide = false;
      } else {
        state.figureTarget = 0.02;
        state.figureHide = true;
      }
    },
    setFigureTurned(turned) {
      state.turnTarget = Math.PI / 2 + 0.18 + (turned ? Math.PI : 0);
    },
    setStoryLamp(level) {
      state.storyLamp = level;
    },
    clickLamp() {
      state.userLamp = 0.32;
      state.footTimer = 7;
      state.footTarget = 0.62;
    },
    update(dt, time, story) {
      state.storyLamp = story.lampLevel;
      if (state.footTimer > 0) {
        state.footTimer -= dt;
        if (state.footTimer <= 0) {
          state.userLamp = 1;
          state.footTarget = 0;
        }
      }
      state.lampLevel = state.storyLamp * state.userLamp;
      const flick = 0.94 + 0.05 * Math.sin(time * 1.7) + 0.01 * Math.sin(time * 5.3);
      lampLight.intensity = 3.4 * state.lampLevel * flick;
      ticketLight.intensity = 1.5 * (0.85 + 0.15 * Math.sin(time * 0.7));
      lampGlassMat.color.setRGB(1.35 * state.lampLevel, 0.86 * state.lampLevel, 0.45 * state.lampLevel);
      lampGlow.material.opacity = 0.3 * state.lampLevel;
      footMat.opacity = damp(footMat.opacity, state.footTarget, 2.2, dt);

      // 人物的消失/重新出现像一小口雾，避免生硬的切换
      state.figureScale = damp(state.figureScale, state.figureTarget, 2.2, dt);
      if (state.figureHide && state.figureScale < 0.05) {
        waiting.visible = false;
      } else if (state.visible) {
        waiting.visible = true;
      }
      waiting.scale.setScalar(Math.max(0.02, state.figureScale));
      state.turnCurrent = damp(state.turnCurrent, state.turnTarget, 2.4, dt);
      waiting.rotation.y = state.turnCurrent + Math.sin(time * 0.7) * 0.012;
      waiting.position.y = platformY + Math.sin(time * 1.1) * 0.002;

      // 吊灯、幽灵、猫尾轻微摆动
      for (let i = 0; i < hangingLanterns.length; i++) {
        hangingLanterns[i].rotation.z = Math.sin(time * 0.6 + i * 1.4) * 0.045;
        hangingLanterns[i].rotation.x = Math.cos(time * 0.5 + i) * 0.03;
      }
      for (const ghost of ghosts) {
        ghost.rotation.z = Math.sin(time * 0.55 + ghost.userData.phase) * 0.09;
        ghost.rotation.x = Math.cos(time * 0.42 + ghost.userData.phase) * 0.05;
      }
    },
  };

  // 让站台灯与花瓣状灯罩在故事最暗时仍然可辨
  return api;
}
