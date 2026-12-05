/* 最后一节车厢 · 歪斜的维多利亚村舍、钟楼、水井与村道陈设 */
import * as THREE from 'three';
import { MAT } from './materials.js';
import { addGableRoof } from './roof.js';
import {
  addWindow,
  addDoor,
  addStoryWindow,
  addLantern,
  addBanner,
  addCart,
  addStoneWall,
  addBench,
  addCat,
  makeWreath,
  warmPaneMaterial,
  makeGlowSprite,
  addFence,
} from './props.js';
import { createCarvedPumpkin } from './pumpkins.js';
import { clockFaceTexture, signTexture } from './textures.js';
import { makeCanvas, makeRng } from './utils.js';

const TAU = Math.PI * 2;

function stripedCanvas() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rng = makeRng(41);
  ctx.fillStyle = '#a88a63';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = '#481c1c';
      ctx.fillRect((i / 8) * 256, 0, 32, 256);
    }
  }
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(20,12,8,${0.02 + rng() * 0.05})`;
    ctx.fillRect(0, rng() * 256, 256, 1 + rng() * 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const AWNING_TEX = stripedCanvas();

function addChimney(parent, opts = {}) {
  const { x = 0.4, z = -0.2, y = 0, height = 0.55, lean = 0.05 } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rng = makeRng(Math.round((x + 3) * 100 + (z + 5) * 10) + 3);
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.15, height * 0.6, 0.15), MAT.stoneCold);
  lower.position.y = height * 0.3;
  lower.rotation.z = lean * 0.4;
  g.add(lower);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.13, height * 0.42, 0.13), MAT.stoneCold);
  upper.position.set(lean * 0.16, height * 0.72, 0);
  upper.rotation.z = lean;
  g.add(upper);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.18), MAT.wetStone);
  cap.position.set(lean * 0.22, height * 0.95, 0);
  cap.rotation.z = lean;
  g.add(cap);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 8), MAT.soot);
  pot.position.set(lean * 0.24, height * 1.02, 0);
  g.add(pot);
  parent.add(g);
  const tip = new THREE.Vector3(lean * 0.24, height * 1.06, 0);
  g.updateWorldMatrix(true, false);
  return { group: g, tipLocal: tip, tipWorld: g.localToWorld(tip.clone()), phase: rng() * 10 };
}

function addDormer(parent, opts = {}) {
  const { x = 0, y = 1.6, z = 0.2, w = 0.3, h = 0.3, lit = true } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.32), MAT.plaster);
  box.position.y = h / 2;
  box.castShadow = true;
  g.add(box);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.85, 0.16, 4), MAT.slate);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = h + 0.06;
  roof.scale.set(1, 1, 1.1);
  g.add(roof);
  addWindow(g, { x: 0, y: h * 0.55, z: 0.165, w: w * 0.56, h: h * 0.55, lit, strength: 0.9 });
  parent.add(g);
  return g;
}

function addHangingSign(parent, opts = {}) {
  const { x, y, z, text = ['THE HOLLOW', 'LANTERN'], width = 0.5, height = 0.3, moon = false } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, 0.34), MAT.iron);
  arm.position.set(0, 0.12, 0.15);
  g.add(arm);
  const curve = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.01, 4, 8, Math.PI / 2), MAT.iron);
  curve.position.set(0, 0.07, 0.29);
  curve.rotation.y = Math.PI / 2;
  g.add(curve);
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.02), MAT.iron);
  bracket.position.set(0, 0.02, 0.0);
  g.add(bracket);
  for (const dz of [-0.05, 0.05]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.1, 3), MAT.iron);
    chain.position.set(0, 0.05, 0.25 + dz);
    g.add(chain);
  }
  const board = new THREE.Group();
  board.position.set(0, -0.06, 0.25);
  const tex = signTexture(text, {
    width: 512,
    height: 256,
    bg: '#241f18',
    color: '#e8d4a8',
    fontSize: 42,
    letterSpacing: 3,
    border: 'rgba(180,150,100,0.35)',
  });
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide })
  );
  board.add(face);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.02), MAT.wood);
  edge.position.z = -0.012;
  board.add(edge);
  if (moon) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(height * 0.22, 16), MAT.brass);
    m.position.set(width * 0.32, height * 0.05, 0.011);
    board.add(m);
    const bite = new THREE.Mesh(new THREE.CircleGeometry(height * 0.18, 16), MAT.oxbloodDeep);
    bite.position.set(width * 0.35, height * 0.08, 0.012);
    board.add(bite);
  }
  g.add(board);
  g.userData.board = board;
  parent.add(g);
  return g;
}

function addGutter(parent, opts = {}) {
  const { x = 0, y = 1.4, z = 0, length = 1.8, dir = 'x' } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, length, 6), MAT.copper);
  tube.rotation.z = dir === 'x' ? Math.PI / 2 : 0;
  if (dir === 'z') tube.rotation.x = Math.PI / 2;
  g.add(tube);
  const down = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, y * 0.9, 6), MAT.copperPatina);
  down.position.set(dir === 'x' ? length / 2 - 0.05 : 0, -y * 0.44, dir === 'x' ? 0 : length / 2 - 0.05);
  g.add(down);
  parent.add(g);
  return g;
}

function createHouse(opts) {
  const {
    x,
    z,
    ground,
    w = 1.6,
    d = 0.95,
    h = 1.3,
    roofRise = 0.55,
    ridge = 'x',
    wallMat = MAT.plaster,
    roofMat = MAT.slate,
    lit = [1, 0, 1, 0],
    doorX = 0.15,
    dormer = false,
    jetty = false,
    timber = false,
    sign = null,
    shop = false,
    crooked = 0,
    lean = 0,
    wreath = false,
    chimney = [0.38, -0.18, 0.62],
    storyWindow = false,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, ground, z);
  g.rotation.y = crooked;
  // 地基
  const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.22, d + 0.14), MAT.stone);
  found.position.y = 0.02;
  found.receiveShadow = true;
  found.castShadow = true;
  g.add(found);
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.16, 0);
  bodyGroup.rotation.z = lean;
  g.add(bodyGroup);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  bodyGroup.add(body);
  // 微弯的墙面：木板/灰泥的轻微起伏
  const bump1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32, h * 0.96, 0.02), wallMat);
  bump1.position.set(-w * 0.2, h / 2, d / 2 + 0.002);
  bodyGroup.add(bump1);

  if (jetty) {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h * 0.42, d + 0.12), wallMat);
    upper.position.set(0, h * 0.79, 0.04);
    upper.castShadow = true;
    bodyGroup.add(upper);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.08, d + 0.16), MAT.wood);
    beam.position.set(0, h * 0.58, 0.03);
    bodyGroup.add(beam);
  }

  if (timber) {
    const beams = [];
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, h * 0.94, 0.035), MAT.wood);
      b.position.set(sx * (w / 2 - 0.035), h / 2, d / 2 + 0.02);
      bodyGroup.add(b);
      beams.push(b);
    }
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.045, h * 0.9, 0.035), MAT.wood);
      b.position.set(-w / 2 + (i + 1) * (w / 4), h / 2, d / 2 + 0.021);
      b.rotation.z = (i % 2 ? 1 : -1) * 0.02;
      bodyGroup.add(b);
    }
    for (const yy of [0.42, 0.78]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.045, 0.035), MAT.wood);
      b.position.set(0, h * yy, d / 2 + 0.022);
      bodyGroup.add(b);
    }
    // 斜撑
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.045, h * 0.4, 0.035), MAT.wood);
    brace.position.set(-w * 0.25, h * 0.72, d / 2 + 0.023);
    brace.rotation.z = 0.6;
    bodyGroup.add(brace);
  }

  // 屋顶
  addGableRoof(bodyGroup, {
    x: 0,
    y: h,
    z: 0,
    width: w + 0.12,
    depth: d + 0.16,
    rise: roofRise,
    overhang: 0.12,
    ridge,
    material: roofMat,
    rows: 6,
    gableMaterial: wallMat,
    weather: 0.92,
  });
  const roofBaseY = 0.16 + h;

  // 老虎窗
  if (dormer) {
    addDormer(bodyGroup, {
      x: -w * 0.2,
      y: h + roofRise * 0.35,
      z: d * 0.23,
      w: 0.34,
      h: 0.3,
      lit: true,
    });
  }

  // 窗户：正面
  const frontZ = d / 2 + 0.012;
  const winY1 = 0.47;
  const winY2 = h * 0.72;
  const winW = Math.min(0.24, w * 0.2);
  const winH = Math.min(0.32, h * 0.26);
  const nWindows = w > 1.4 ? 3 : 2;
  for (let i = 0; i < nWindows; i++) {
    const wx = -w / 2 + (i + 0.5) * (w / nWindows);
    if (Math.abs(wx - doorX) < 0.2) continue;
    const isLit = lit[i % lit.length] === 1;
    addWindow(bodyGroup, {
      x: wx,
      y: winY1,
      z: frontZ,
      w: winW,
      h: winH,
      lit: isLit,
      strength: 0.72 + (i % 3) * 0.08,
      shutters: i % 2 === 0,
      curtains: isLit && i % 3 === 1,
    });
    if (isLit) {
      const halo = makeGlowSprite(0xffb264, 0.5, 0.13);
      halo.position.set(wx, winY1, frontZ + 0.1);
      bodyGroup.add(halo);
    }
    if (h > 1.15) {
      if (storyWindow && Math.abs(wx - w * 0.24) < 0.16) continue;
      addWindow(bodyGroup, {
        x: wx,
        y: winY2,
        z: frontZ,
        w: winW * 0.92,
        h: winH * 0.92,
        lit: lit[(i + 2) % lit.length] === 1,
        strength: 0.68,
        curtains: i % 2 === 1,
      });
    }
  }
  // 侧窗
  addWindow(bodyGroup, {
    x: w / 2 + 0.012,
    y: winY1 + 0.08,
    z: -d * 0.06,
    w: winW * 0.9,
    h: winH * 0.9,
    lit: lit[1] === 1,
    orientation: Math.PI / 2,
    strength: 0.7,
  });

  // 故事里的远窗：起初全黑，第二圈亮起
  let storyWin = null;
  if (storyWindow) {
    storyWin = addStoryWindow(bodyGroup, {
      x: w * 0.24,
      y: winY2,
      z: frontZ + 0.005,
      w: winW * 1.18,
      h: winH * 1.18,
    });
    const glow = makeGlowSprite(0xffc27a, 1.15, 0);
    glow.position.set(w * 0.24, winY2, frontZ + 0.12);
    bodyGroup.add(glow);
    storyWin.glow = glow;
    const glow2 = makeGlowSprite(0xffb264, 2.0, 0);
    glow2.position.set(w * 0.24, winY2, frontZ + 0.16);
    bodyGroup.add(glow2);
    storyWin.glow2 = glow2;
    storyWin.group.userData.noMerge = true;
  }

  // 门
  addDoor(bodyGroup, {
    x: doorX,
    y: 0,
    z: d / 2 + 0.01,
    w: 0.32,
    h: 0.56,
    canopy: true,
    steps: 1,
    wreath,
  });

  // 烟囱
  const hseed = makeRng(Math.round((x + 10) * 1013 + (z + 10) * 77) + 5);
  const chim = addChimney(g, {
    x: chimney[0],
    z: chimney[1],
    y: 0.16 + h + roofRise * 0.5,
    height: 0.62,
    lean: (hseed() - 0.5) * 0.1,
  });

  // 檐沟
  addGutter(bodyGroup, { x: 0, y: h + 0.03, z: d / 2 + 0.1, length: w + 0.15, dir: 'x' });

  // 招牌
  let signObj = null;
  if (sign) {
    signObj = addHangingSign(bodyGroup, {
      x: w * 0.33,
      y: h + 0.25,
      z: d / 2 + 0.05,
      text: sign,
      width: 0.46,
      height: 0.28,
      moon: sign[0] === 'MOON',
    });
  }

  // 店铺：遮阳篷 + 凸窗
  if (shop) {
    const bayW = w * 0.55;
    const bay = new THREE.Group();
    bay.position.set(-w * 0.24, 0.36, d / 2 + 0.1);
    const bayBody = new THREE.Mesh(new THREE.BoxGeometry(bayW, 0.55, 0.2), MAT.woodWarm);
    bayBody.position.y = 0.27;
    bayBody.castShadow = true;
    bay.add(bayBody);
    addWindow(bay, { x: 0, y: 0.34, z: 0.11, w: bayW * 0.72, h: 0.36, lit: true, strength: 1.2 });
    const bayRoof = new THREE.Mesh(new THREE.BoxGeometry(bayW + 0.08, 0.035, 0.28), MAT.slate);
    bayRoof.position.set(0, 0.58, 0.03);
    bayRoof.rotation.x = 0.14;
    bay.add(bayRoof);
    bodyGroup.add(bay);

    const awning = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.86, 0.34, 1, 1),
      new THREE.MeshStandardMaterial({ map: AWNING_TEX, roughness: 0.9, side: THREE.DoubleSide })
    );
    awning.rotation.x = -Math.PI / 2 + 0.42;
    awning.position.set(0.1, h * 0.62, d / 2 + 0.19);
    bodyGroup.add(awning);
    const fringeMat = new THREE.MeshStandardMaterial({ map: AWNING_TEX, roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 10; i++) {
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 3), fringeMat);
      tri.position.set(w * 0.33 - i * 0.075, h * 0.62 - 0.2, d / 2 + 0.33);
      tri.rotation.x = Math.PI;
      tri.scale.set(0.8, 1, 0.3);
      bodyGroup.add(tri);
    }
  }

  // 门前一盏小灯
  if (lit[0] === 1) {
    addLantern(bodyGroup, {
      x: doorX + 0.22,
      y: 0.78,
      z: d / 2 + 0.08,
      scale: 0.55,
      hanging: false,
      light: false,
    });
  }

  // 门口的小南瓜
  if (opts.pumpkin !== false) {
    const pk = createCarvedPumpkin(opts.pumpkinRadius || 0.075, opts.pumpkinMood || 'grin', 70 + Math.round(x * 13), 0.45);
    pk.group.position.set(doorX - 0.27, 0.012, d / 2 + 0.16);
    pk.group.rotation.y = 0.38;
    g.add(pk.group);
  }

  return {
    group: g,
    bodyGroup,
    storyWin,
    signObj,
    chimney: chim,
    roofTop: new THREE.Vector3(x, ground + roofBaseY + roofRise, z),
  };
}

function createTower(scene, groundAt) {
  const x = -6.95;
  const z = -4.5;
  const ground = groundAt(x, z);
  const g = new THREE.Group();
  g.position.set(x, ground, z);
  g.rotation.z = 0.018;
  // 基座与塔身
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.3, 0.72), MAT.stoneCold);
  base.position.y = 0.15;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.0, 0.52), MAT.stone);
  shaft.position.y = 1.15;
  shaft.castShadow = true;
  g.add(shaft);
  // 角石
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const q = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.09), MAT.stoneCold);
        q.position.set(sx * 0.245, 0.35 + i * 0.38, sz * 0.245);
        g.add(q);
      }
    }
  }
  // 束带层
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.64), MAT.stoneCold);
  band.position.y = 2.18;
  g.add(band);
  // 钟室
  const belfry = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.62, 0.58), MAT.stone);
  belfry.position.y = 2.5;
  g.add(belfry);
  // 钟室拱洞
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const archGroup = new THREE.Group();
    archGroup.rotation.y = angle;
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.34), MAT.soot);
    dark.position.set(0, 2.5, 0.295);
    archGroup.add(dark);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.11, 10, 1, true), MAT.brassAged);
    bell.position.set(0, 2.47, 0.31);
    bell.rotation.x = Math.PI;
    archGroup.add(bell);
    // 拱形石框
    for (let i = 0; i < 7; i++) {
      const a = Math.PI - (i / 6) * Math.PI;
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.07), MAT.stoneCold);
      stone.position.set(Math.cos(a) * 0.145, 2.56 + Math.sin(a) * 0.145, 0.3);
      stone.rotation.z = a - Math.PI / 2;
      archGroup.add(stone);
    }
    g.add(archGroup);
  }
  // 时钟（+Z 与 +X）
  for (const angle of [0, Math.PI / 2]) {
    const cg = new THREE.Group();
    cg.rotation.y = angle;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 24), MAT.brassAged);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 1.72, 0.29);
    cg.add(rim);
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.17, 28),
      new THREE.MeshStandardMaterial({ map: clockFaceTexture(), color: 0x97886a, roughness: 0.7, metalness: 0.03, envMapIntensity: 0.25 })
    );
    face.position.set(0, 1.72, 0.318);
    cg.add(face);
    g.add(cg);
  }
  // 尖顶
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 4), MAT.slateDark);
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 3.42;
  spire.castShadow = true;
  g.add(spire);
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.35, 4), MAT.brass);
  finial.position.y = 4.15;
  g.add(finial);
  const moonFinial = new THREE.Mesh(new THREE.CircleGeometry(0.06, 14), MAT.brass);
  moonFinial.position.set(0, 4.3, 0.01);
  g.add(moonFinial);
  const bite = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14), MAT.slateDark);
  bite.position.set(0.028, 4.32, 0.012);
  g.add(bite);
  // 底部门与暖窗
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.04), MAT.wood);
  door.position.set(0, 0.32, 0.27);
  g.add(door);
  addWindow(g, { x: -0.17, y: 0.78, z: 0.262, w: 0.11, h: 0.16, lit: true, strength: 0.5, sill: false });
  // 钟楼基座旁的灯
  addLantern(g, { x: 0.36, y: 0.62, z: 0.18, scale: 0.55, hanging: true, light: false });
  scene.add(g);
  return g;
}

export function createVillage(scene, groundAt) {
  const group = new THREE.Group();
  group.name = 'village';
  scene.add(group);
  const rng = makeRng(4242);
  const chimneys = [];
  const signSwayers = [];

  // 钟楼
  const tower = createTower(group, groundAt);

  // 村舍
  const houses = [];
  const houseY = (x, z) => groundAt(x, z);

  // 01 旅店：宽檐、木构架、悬挑招牌
  const inn = createHouse({
    x: -3.55,
    z: -4.86,
    ground: houseY(-3.55, -4.86),
    w: 1.85,
    d: 0.95,
    h: 1.5,
    roofRise: 0.62,
    ridge: 'x',
    wallMat: MAT.plasterOchre,
    roofMat: MAT.slate,
    lit: [1, 0, 1, 1],
    doorX: 0.2,
    timber: true,
    jetty: true,
    dormer: true,
    sign: ['THE HOLLOW', 'LANTERN'],
    wreath: true,
    chimney: [0.52, -0.2, 0.75],
    pumpkinRadius: 0.1,
  });
  group.add(inn.group);
  houses.push(inn);
  if (inn.signObj) inn.signObj.userData.noMerge = true;
  chimneys.push(inn.chimney);
  if (inn.signObj) signSwayers.push(inn.signObj);

  // 02 细高的小楼：正山墙、陡坡、故事中的黑窗
  const tall = createHouse({
    x: -2.15,
    z: -4.92,
    ground: houseY(-2.15, -4.92),
    w: 1.05,
    d: 0.84,
    h: 1.95,
    roofRise: 0.78,
    ridge: 'z',
    wallMat: MAT.plasterCool,
    roofMat: MAT.slateDark,
    lit: [1, 0, 0, 0],
    doorX: 0.0,
    dormer: false,
    sign: null,
    chimney: [-0.3, -0.1, 0.8],
    storyWindow: true,
    pumpkin: true,
    pumpkinMood: 'cat',
  });
  group.add(tall.group);
  houses.push(tall);
  chimneys.push(tall.chimney);

  // 03 低矮村舍：小门廊
  const cottage = createHouse({
    x: -5.25,
    z: -4.5,
    ground: houseY(-5.25, -4.5),
    w: 1.35,
    d: 0.88,
    h: 1.05,
    roofRise: 0.45,
    ridge: 'x',
    wallMat: MAT.plaster,
    roofMat: MAT.slate,
    lit: [1, 1, 0, 0],
    doorX: -0.28,
    dormer: false,
    chimney: [0.34, -0.15, 0.55],
    pumpkin: true,
    pumpkinMood: 'o',
  });
  group.add(cottage.group);
  houses.push(cottage);
  chimneys.push(cottage.chimney);

  // 04 店铺：凸窗、条纹遮阳篷、月徽招牌
  const shop = createHouse({
    x: -0.45,
    z: -4.9,
    ground: houseY(-0.45, -4.9),
    w: 1.55,
    d: 0.95,
    h: 1.35,
    roofRise: 0.52,
    ridge: 'x',
    wallMat: MAT.plasterRose,
    roofMat: MAT.slate,
    lit: [1, 1, 1, 0],
    doorX: 0.36,
    shop: true,
    sign: ['MOON', '& MOTH'],
    chimney: [-0.5, -0.2, 0.65],
    pumpkin: true,
    pumpkinMood: 'grin',
    pumpkinRadius: 0.1,
  });
  group.add(shop.group);
  houses.push(shop);
  if (shop.signObj) shop.signObj.userData.noMerge = true;
  chimneys.push(shop.chimney);
  if (shop.signObj) signSwayers.push(shop.signObj);

  // 05 歪斜小屋：一半藏进树影
  const crooked = createHouse({
    x: 1.15,
    z: -5.02,
    ground: houseY(1.15, -5.02),
    w: 0.92,
    d: 0.76,
    h: 1.25,
    roofRise: 0.5,
    ridge: 'z',
    wallMat: MAT.plasterCool,
    roofMat: MAT.slateDark,
    lit: [0, 1, 0, 0],
    doorX: 0.1,
    crooked: 0.06,
    lean: 0.035,
    chimney: [0.25, -0.1, 0.6],
    pumpkin: false,
  });
  group.add(crooked.group);
  houses.push(crooked);
  chimneys.push(crooked.chimney);

  // 村舍前的小栅栏、木箱、南瓜
  addStoneWall(group, -6.2, groundAt(-6.2, -2.6), -2.6, 1.1, Math.PI / 2, 0.18);
  // 店铺门口的条板箱
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.24), MAT.wood);
  crate.position.set(0.05, groundAt(0.05, -4.3) + 0.09, -4.3);
  crate.rotation.y = 0.3;
  group.add(crate);
  for (let i = 0; i < 3; i++) {
    const pk = createCarvedPumpkin(0.055 + i * 0.008, 'grin', 90 + i, 0.4);
    pk.group.position.set(-0.02 + i * 0.075, groundAt(0.05, -4.3) + 0.18, -4.32 + (i % 2) * 0.06);
    pk.group.rotation.y = 0.2 + i * 0.3;
    group.add(pk.group);
  }

  // 丰收横幅
  addBanner(group, -4.25, groundAt(-4.25, -4.05) + 1.55, -4.04, 0.03, 0.95, 0.36);

  // 木制南瓜车（站台外）
  const cart = addCart(group, -6.7, groundAt(-6.7, 2.55), 2.55, 0.55);
  for (let i = 0; i < 4; i++) {
    const pk = createCarvedPumpkin(0.065 + (i % 2) * 0.012, i % 2 ? 'cat' : 'grin', 110 + i, 0.4);
    pk.group.position.set(-6.78 + (i % 2) * 0.12, groundAt(-6.7, 2.55) + 0.24, 2.48 + Math.floor(i / 2) * 0.1);
    pk.group.rotation.y = 0.4 + i;
    group.add(pk.group);
  }

  // ---- 小墓园：内圈安静的西侧一角 ----
  const cemetery = new THREE.Group();
  cemetery.position.set(-4.25, groundAt(-4.25, -1.35), -1.35);
  cemetery.rotation.y = 0.1;
  const graveRng = makeRng(5150);
  for (let i = 0; i < 5; i++) {
    const gx = -0.55 + (i % 3) * 0.55 + (i === 3 ? -0.2 : 0) + (i === 4 ? 0.5 : 0);
    const gz = i < 3 ? 0 : 0.5;
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.3 + graveRng() * 0.1, 0.055),
      MAT.stoneCold
    );
    stone.position.set(gx, 0.15 + graveRng() * 0.02, gz);
    stone.rotation.z = (graveRng() - 0.5) * 0.18;
    stone.rotation.y = (graveRng() - 0.5) * 0.2;
    stone.castShadow = true;
    cemetery.add(stone);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8, 1, false, 0, Math.PI), MAT.stoneCold);
    cap.rotation.z = Math.PI / 2;
    cap.rotation.x = Math.PI / 2;
    cap.position.set(gx, 0.31 + graveRng() * 0.02, gz);
    cemetery.add(cap);
    // 刻痕
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.005), MAT.iron);
    cross.position.set(gx, 0.25, gz + 0.031);
    cemetery.add(cross);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.005), MAT.iron);
    crossV.position.set(gx, 0.235, gz + 0.031);
    cemetery.add(crossV);
  }
  // 铁栅栏围住墓园
  for (const [fx, fz, fl, fr] of [
    [-4.25, -2.0, 1.5, 0],
    [-4.25, -0.7, 1.5, 0],
    [-5.0, -1.35, 1.3, Math.PI / 2],
  ]) {
    addFence(cemetery, { x: fx + 4.25, y: 0, z: fz + 1.35, length: fl, rot: fr, height: 0.28, stoneBase: false });
  }
  addCat(cemetery, 0.6, 0.02, -0.35, -1.2, 0.7);
  cemetery.userData.noMerge = false;
  group.add(cemetery);

  // ---- 菜园与小木栅 ----
  const garden = new THREE.Group();
  garden.position.set(2.15, groundAt(2.15, 0.75), 0.75);
  garden.rotation.y = -0.4;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.7), MAT.soil);
  soil.position.y = 0.02;
  garden.add(soil);
  for (let i = 0; i < 3; i++) {
    const row = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, 0.09), MAT.mossDark);
    row.position.set(0, 0.05, -0.22 + i * 0.21);
    garden.add(row);
  }
  for (let i = 0; i < 4; i++) {
    const pk = createCarvedPumpkin(0.06 + (i % 2) * 0.015, i % 2 ? 'sly' : 'o', 150 + i, 0.4);
    pk.group.position.set(-0.3 + (i % 2) * 0.5, 0.05, -0.15 + Math.floor(i / 2) * 0.4);
    pk.group.rotation.y = 0.2 + i;
    garden.add(pk.group);
  }
  addFence(garden, { x: 0, y: 0, z: 0.38, length: 1.1, rot: 0, height: 0.24, stoneBase: false });
  group.add(garden);

  // ---- 小水井：村子中心安静的焦点
  const villageLightY = (x, z) => groundAt(x, z) + 1.0;
  const wellX = 0.15;
  const wellZ = -0.25;
  const wellY = groundAt(wellX, wellZ);
  const well = new THREE.Group();
  well.position.set(wellX, wellY, wellZ);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.36, 14, 1, true), MAT.stone);
  ring.position.y = 0.18;
  ring.castShadow = true;
  well.add(ring);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.27, 14), MAT.water);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.13;
  well.add(water);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 5, 14), MAT.stoneCold);
  rim.position.y = 0.36;
  rim.rotation.x = Math.PI / 2;
  well.add(rim);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), MAT.wood);
    post.position.set(sx * 0.3, 0.75, 0);
    well.add(post);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), MAT.wood);
  axle.rotation.z = Math.PI / 2;
  axle.position.y = 1.05;
  well.add(axle);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.1, 8), MAT.wood);
  bucket.position.set(0, 0.86, 0);
  well.add(bucket);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.18, 3), MAT.iron);
  rope.position.set(0, 0.98, 0);
  well.add(rope);
  // 小井顶
  const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 4), MAT.slate);
  wellRoof.rotation.y = Math.PI / 4;
  wellRoof.position.y = 1.28;
  well.add(wellRoof);
  addLantern(well, { x: 0.3, y: 0.88, z: 0.02, scale: 0.42, hanging: false, light: false });
  well.userData.noMerge = false;
  group.add(well);
  const wellLight = new THREE.PointLight(0xffb264, 1.5, 2.2, 2);
  wellLight.position.set(wellX + 0.42, wellY + 1.0, wellZ + 0.05);
  scene.add(wellLight);
  const innLight = new THREE.PointLight(0xffb36a, 3.4, 3.0, 2);
  innLight.position.set(-3.35, villageLightY(-3.35, -4.1), -4.15);
  scene.add(innLight);
  const shopLight = new THREE.PointLight(0xffb36a, 2.6, 2.6, 2);
  shopLight.position.set(-0.5, villageLightY(-0.5, -4.15), -4.18);
  scene.add(shopLight);
  const laneLight = new THREE.PointLight(0xff9e52, 1.2, 3.4, 2);
  laneLight.position.set(-5.2, groundAt(-5.2, -3.8) + 1.4, -3.8);
  scene.add(laneLight);

  // 小栅栏与长椅，增加生活气
  addBench(group, 1.5, groundAt(1.5, 1.6), 1.6, -0.9, 0.85);
  const cat = addCat(group, 1.22, groundAt(1.22, 1.35), 1.35, -0.6, 0.8);
  cat.userData.noMerge = true;

  // 店旁灌木
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x35402a, roughness: 0.95, envMapIntensity: 0.2 });
  for (let i = 0; i < 10; i++) {
    const bx = -5.8 + rng() * 7.2;
    const bz = -4.45 + rng() * 0.3;
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.1 + rng() * 0.1, 7, 5), bushMat);
    bush.position.set(bx, groundAt(bx, bz) + 0.08, bz);
    bush.scale.set(1.2, 0.7, 1.0);
    group.add(bush);
  }

  return {
    group,
    houses,
    tower,
    chimneys,
    signSwayers,
    storyWindow: tall.storyWin,
    well,
    cat,
    update(dt, time) {
      for (let i = 0; i < signSwayers.length; i++) {
        const s = signSwayers[i];
        s.userData.board.rotation.z = Math.sin(time * 0.7 + i * 1.7) * 0.035;
        s.userData.board.rotation.x = Math.cos(time * 0.55 + i) * 0.025;
      }
      cat.rotation.y = -0.6 + Math.sin(time * 0.3) * 0.05;
      cat.userData.tail.rotation.y = Math.sin(time * 0.8) * 0.15;
    },
  };
}
