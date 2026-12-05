/* 最后一节车厢 · 蒸汽机车、三节客车与乘客剪影 */
import * as THREE from 'three';
import { MAT, FY } from './materials.js';
import { WORLD } from './config.js';
import { makeCanvas, makeRng, textTexture } from './utils.js';
import { createCarvedPumpkin } from './pumpkins.js';
import { mergeStatic } from './optimize.js';

const TWO_PI = Math.PI * 2;

function canvasTex(draw, w = 128, h = 128) {
  const { canvas, ctx } = makeCanvas(w, h);
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function passengerTexture(kind) {
  return canvasTex((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8,6,9,0.97)';
    const cx = w / 2;
    if (kind === 'lady') {
      // 宽檐帽 + 披肩
      ctx.beginPath();
      ctx.ellipse(cx, 102, 44, 24, 0, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, 64, 21, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 48, 38, 9, 0, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 34, 20, 12, 0, 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,206,140,0.36)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx + 7, 64, 18, -1.1, 0.9);
      ctx.stroke();
    } else if (kind === 'man') {
      ctx.beginPath();
      ctx.ellipse(cx, 106, 40, 22, 0, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, 62, 18, 0, TWO_PI);
      ctx.fill();
      ctx.fillRect(cx - 23, 42, 46, 7);
      ctx.fillRect(cx - 14, 8, 28, 36);
      ctx.fillStyle = 'rgba(235,208,162,0.2)';
      ctx.fillRect(cx - 21, 72, 42, 3);
    } else if (kind === 'child') {
      ctx.beginPath();
      ctx.ellipse(cx, 112, 34, 18, 0, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, 79, 15, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 66, 20, 11, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillRect(cx + 12, 60, 12, 5);
    } else if (kind === 'watcherBack') {
      // 转身之后：只看到帽顶与肩背
      ctx.beginPath();
      ctx.ellipse(cx, 118, 50, 30, 0, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, 76, 22, Math.PI * 0.05, Math.PI * 1.95);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 55, 40, 9, 0, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 38, 20, 14, 0, 0, TWO_PI);
      ctx.fill();
      // 后颈的暖边
      ctx.strokeStyle = 'rgba(255,198,124,0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, 78, 19, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      // watcher：坐着，面朝外
      ctx.beginPath();
      ctx.ellipse(cx, 116, 48, 30, 0, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, 74, 21, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 54, 38, 8, 0, 0, TWO_PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 38, 19, 13, 0, 0, TWO_PI);
      ctx.fill();
      // 苍白的面孔
      const g = ctx.createRadialGradient(cx, 76, 3, cx, 76, 20);
      g.addColorStop(0, 'rgba(228,235,223,0.9)');
      g.addColorStop(0.7, 'rgba(190,205,198,0.55)');
      g.addColorStop(1, 'rgba(190,205,198,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, 77, 15, 18, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,24,26,0.65)';
      ctx.beginPath();
      ctx.arc(cx - 5, 74, 2.2, 0, TWO_PI);
      ctx.arc(cx + 5, 74, 2.2, 0, TWO_PI);
      ctx.fill();
    }
  });
}

const PASSENGER_TEX = {
  lady: passengerTexture('lady'),
  man: passengerTexture('man'),
  child: passengerTexture('child'),
  watcher: passengerTexture('watcher'),
  watcherBack: passengerTexture('watcherBack'),
};

const WARM_COLOR = new THREE.Color(1.18, 0.76, 0.4);
const WARM_DIM = new THREE.Color(0.14, 0.085, 0.05);
const PALE_COLOR = new THREE.Color(0.76, 0.98, 1.0);

function wheelMesh(radius, width, mat, spokes = 6, crank = false) {
  const g = new THREE.Group();
  const tireGeo = new THREE.TorusGeometry(radius * 0.9, radius * 0.12, 6, 18);
  tireGeo.rotateY(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, mat);
  g.add(tire);
  const discGeo = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.55, 14);
  discGeo.rotateZ(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, MAT.ironRough);
  g.add(disc);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(width * 0.5, radius * 0.72, radius * 0.055), mat);
    sp.rotation.x = a;
    sp.position.y = Math.cos(a) * radius * 0.36;
    sp.position.z = Math.sin(a) * radius * 0.36;
    g.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.14, radius * 0.14, width * 0.9, 8), MAT.brassAged);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  if (crank) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.065, radius * 0.065, width * 0.9, 8), MAT.brass);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, radius * 0.52, 0);
    g.add(pin);
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  mergeStatic(g, { minCount: 2 });
  g.userData.noMerge = true;
  return g;
}

function buildLoco() {
  const g = new THREE.Group();
  const rng = makeRng(1301);

  // 车架
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 1.38), MAT.ironRough);
  frame.position.set(0, 0.235, 0.02);
  frame.castShadow = true;
  g.add(frame);

  // 缓冲梁、排障器
  const bufferBeam = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.1), MAT.oxblood);
  bufferBeam.position.set(0, 0.25, 0.73);
  bufferBeam.castShadow = true;
  g.add(bufferBeam);
  for (const side of [-1, 1]) {
    const buf = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.075, 10), MAT.iron);
    buf.rotation.x = Math.PI / 2;
    buf.position.set(side * 0.18, 0.25, 0.8);
    g.add(buf);
  }
  const cow = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.2, 0.018), MAT.iron);
    bar.position.set(-0.22 + i * 0.073, 0.14, 0.84 - Math.abs(i - 3) * 0.026);
    bar.rotation.x = 0.5;
    cow.add(bar);
  }
  const cowRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.018, 0.018), MAT.brassAged);
  cowRail.position.set(0, 0.05, 0.905);
  cow.add(cowRail);
  g.add(cow);

  // 锅炉
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.78, 22, 1), MAT.soot);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.53, 0.18);
  boiler.castShadow = true;
  g.add(boiler);
  // 烟箱
  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.17, 0.16, 22, 1), MAT.ironRough);
  smokebox.rotation.x = Math.PI / 2;
  smokebox.position.set(0, 0.53, 0.62);
  g.add(smokebox);
  const smokeDoor = new THREE.Mesh(new THREE.CircleGeometry(0.155, 20), MAT.iron);
  smokeDoor.position.set(0, 0.53, 0.706);
  g.add(smokeDoor);
  const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.02), MAT.brassAged);
  hinge.position.set(0.08, 0.53, 0.712);
  g.add(hinge);

  // 铜箍
  for (const z of [0.38, 0.1, -0.14]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.171, 0.171, 0.014, 22, 1, true), MAT.brassAged);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.53, z);
    g.add(band);
  }
  // 铆钉
  const rivetGeo = new THREE.SphereGeometry(0.0065, 4, 3);
  const rivets = new THREE.InstancedMesh(rivetGeo, MAT.brassAged, 56);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 56; i++) {
    const z = -0.18 + (i % 14) * 0.057;
    const side = i < 28 ? 1 : -1;
    const a = (i % 3) * 0.4 + 0.8;
    dummy.position.set(side * Math.cos(a) * 0.168, 0.53 + Math.sin(a) * 0.168, z);
    dummy.updateMatrix();
    rivets.setMatrixAt(i, dummy.matrix);
  }
  g.add(rivets);

  // 烟囱
  const stackBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.12, 14), MAT.soot);
  stackBase.position.set(0, 0.72, 0.5);
  g.add(stackBase);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.062, 0.2, 14), MAT.ironRough);
  stack.position.set(0, 0.86, 0.5);
  g.add(stack);
  const stackCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.092, 0.045, 14), MAT.brassAged);
  stackCap.position.set(0, 0.97, 0.5);
  g.add(stackCap);

  // 蒸汽穹顶
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8, 0, TWO_PI, 0, Math.PI / 2), MAT.brassAged);
  dome.position.set(0, 0.66, 0.12);
  dome.scale.set(1, 0.85, 1.15);
  g.add(dome);
  const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.082, 0.04, 14), MAT.brassAged);
  domeBase.position.set(0, 0.665, 0.12);
  g.add(domeBase);

  // 汽笛与铜铃
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.08, 8), MAT.brass);
  whistle.position.set(0, 0.79, 0.27);
  g.add(whistle);
  const bellYoke = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 5, 10, Math.PI), MAT.brassAged);
  bellYoke.position.set(0, 0.79, 0.34);
  bellYoke.rotation.y = Math.PI / 2;
  g.add(bellYoke);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.06, 10, 1, true), MAT.brass);
  bell.position.set(0, 0.755, 0.34);
  bell.rotation.x = Math.PI;
  g.add(bell);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.01, 5, 4), MAT.brassAged);
  clapper.position.set(0, 0.72, 0.34);
  g.add(clapper);

  // 侧水箱与红漆面板
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.78), MAT.oxblood);
    panel.position.set(side * 0.235, 0.42, 0.17);
    panel.castShadow = true;
    g.add(panel);
    const lining = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.74), MAT.gold);
    lining.position.set(side * 0.254, 0.51, 0.17);
    g.add(lining);
    const lining2 = lining.clone();
    lining2.position.y = 0.33;
    g.add(lining2);
    // 踏板
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.016, 1.0), MAT.ironRough);
    board.position.set(side * 0.29, 0.29, 0.1);
    g.add(board);
    // 扶手
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.72, 6), MAT.brassAged);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(side * 0.25, 0.63, 0.22);
    g.add(rail);
    for (const z of [-0.14, 0.58]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 6), MAT.brassAged);
      post.position.set(side * 0.25, 0.58, z);
      g.add(post);
    }
  }

  // 驾驶室
  const cab = new THREE.Group();
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.42), MAT.woodWarm);
  cabFloor.position.set(0, 0.29, -0.4);
  cab.add(cabFloor);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.32, 0.4), MAT.oxblood);
    wall.position.set(side * 0.25, 0.47, -0.41);
    cab.add(wall);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.13), FY.windowWarm);
    win.position.set(side * 0.267, 0.5, -0.37);
    win.rotation.y = side * Math.PI / 2;
    cab.add(win);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.17), MAT.brassAged);
    frameTop.position.set(side * 0.268, 0.575, -0.37);
    cab.add(frameTop);
    const frameSide = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.15, 0.012), MAT.brassAged);
    frameSide.position.set(side * 0.268, 0.5, -0.455);
    cab.add(frameSide);
  }
  const cabFront = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.03), MAT.oxblood);
  cabFront.position.set(0, 0.47, -0.21);
  cab.add(cabFront);
  const cabBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.025), MAT.oxbloodDeep);
  cabBack.position.set(0, 0.45, -0.615);
  cab.add(cabBack);
  // 弧形车顶
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.3, 0);
  roofShape.lineTo(0.3, 0);
  roofShape.quadraticCurveTo(0.32, 0.055, 0.2, 0.07);
  roofShape.quadraticCurveTo(0, 0.105, -0.2, 0.07);
  roofShape.quadraticCurveTo(-0.32, 0.055, -0.3, 0);
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.5, bevelEnabled: false });
  roofGeo.translate(0, 0, -0.66);
  const roof = new THREE.Mesh(roofGeo, MAT.soot);
  roof.position.y = 0.63;
  cab.add(roof);
  g.add(cab);

  // 黄铜号牌
  const numberTex = textTexture(['13'], { width: 128, height: 128, fontSize: 78, font: '600 78px Georgia, serif' });
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.1, 0.1),
      new THREE.MeshStandardMaterial({ map: numberTex, roughness: 0.4, metalness: 0.8, color: 0xffffff })
    );
    plate.position.set(side * 0.255, 0.42, -0.02);
    plate.rotation.y = (side * Math.PI) / 2;
    g.add(plate);
  }

  // 车轮
  const drivers = [];
  const wheels = [
    { z: 0.45, r: 0.078, crank: false },
    { z: 0.08, r: 0.115, crank: true },
    { z: -0.28, r: 0.115, crank: true },
    { z: -0.55, r: 0.08, crank: false },
  ];
  for (const side of [-1, 1]) {
    for (const w of wheels) {
      const wheel = wheelMesh(w.r, 0.045, MAT.oxbloodDeep, w.r > 0.1 ? 7 : 5, w.crank);
      wheel.position.set(side * 0.245, w.r, w.z);
      wheel.userData.noMerge = true;
      g.add(wheel);
      if (w.crank) drivers.push({ wheel, side, z: w.z, r: w.r });
    }
  }
  // 连杆
  const rods = [];
  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.4), MAT.brassAged);
    rod.position.set(side * 0.274, 0.15, -0.1);
    g.add(rod);
    rod.userData.noMerge = true;
    rods.push({ mesh: rod, side });
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 8), MAT.brassAged);
    piston.rotation.x = Math.PI / 2;
    piston.position.set(side * 0.274, 0.15, 0.21);
    g.add(piston);
    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 12), MAT.ironRough);
    cylinder.rotation.x = Math.PI / 2;
    cylinder.position.set(side * 0.274, 0.19, 0.34);
    g.add(cylinder);
  }

  // 前灯
  const lampBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), MAT.brassAged);
  lampBody.position.set(0, 0.73, 0.62);
  lampBody.castShadow = true;
  g.add(lampBody);
  const lampLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.04, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.08, 0.62), toneMapped: false })
  );
  lampLens.position.set(0, 0.73, 0.676);
  g.add(lampLens);
  const lampGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: canvasTex((ctx, w, h) => {
        const grd = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        grd.addColorStop(0, 'rgba(255,224,170,0.9)');
        grd.addColorStop(0.4, 'rgba(255,190,110,0.25)');
        grd.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, w, h);
      }),
      color: 0xffd9a0,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  lampGlow.scale.setScalar(0.075);
  lampGlow.position.set(0, 0.73, 0.7);
  g.add(lampGlow);
  const spot = new THREE.SpotLight(0xffb867, 0.28, 2.6, 0.3, 0.95, 1.2);
  spot.position.set(0, 0.73, 0.67);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, 0.2, 4);
  g.add(spotTarget);
  spot.target = spotTarget;
  g.add(spot);

  // 火箱微光
  const fire = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.55, 0.16), toneMapped: false })
  );
  fire.position.set(0, 0.31, -0.58);
  fire.userData.noMerge = true;
  g.add(fire);

  // 秋日花环 + 小南瓜灯
  const garlandMat = new THREE.MeshStandardMaterial({ color: 0xb06a32, roughness: 0.75, envMapIntensity: 0.3 });
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.018, 4, 3), garlandMat);
    const t = i / 13;
    leaf.position.set(-0.22 + t * 0.44, 0.3 - Math.sin(t * Math.PI) * 0.06, 0.86 - Math.sin(t * Math.PI) * 0.02);
    leaf.scale.set(1.4, 0.5, 0.8);
    g.add(leaf);
  }
  const tinyPumpkin = createCarvedPumpkin(0.075, 'grin', 9, 0.5);
  tinyPumpkin.group.userData.noMerge = true;
  tinyPumpkin.group.position.set(0.03, 0.25, 0.74);
  tinyPumpkin.group.rotation.y = 0;
  g.add(tinyPumpkin.group);
  tinyPumpkin.glow.scale.setScalar(0.18);
  tinyPumpkin.core.scale.setScalar(0.05);

  mergeStatic(g, { minCount: 2 });
  return {
    group: g,
    stack: new THREE.Vector3(0, 0.99, 0.5),
    rods,
    drivers,
    fire,
    lampGlow,
    fireGlow: tinyPumpkin.core,
    spot,
    wheelList: [],
  };
}

function roofGeometry(length = 1.1, width = 0.42, height = 0.17) {
  const s = new THREE.Shape();
  const w = width / 2;
  s.moveTo(-w, 0);
  s.lineTo(w, 0);
  s.lineTo(w, 0.045);
  s.quadraticCurveTo(w * 0.92, height, 0, height);
  s.quadraticCurveTo(-w * 0.92, height, -w, 0.045);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false, curveSegments: 10 });
  geo.translate(0, 0, -length / 2);
  return geo;
}

function crescentGeometry(radius = 0.045) {
  const shape = new THREE.Shape();
  const R = radius;
  const r = radius * 0.82;
  const dx = radius * 0.42;
  // 外弧
  for (let i = 0; i <= 18; i++) {
    const a = -Math.PI / 2 + (i / 18) * Math.PI * 2;
    const x = Math.cos(a) * R;
    const y = Math.sin(a) * R;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  // 用遮挡不现实，改为一个弯月多边形
  const p = [];
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI / 2 + (i / 16) * Math.PI;
    p.push([Math.cos(a) * R, Math.sin(a) * R]);
  }
  for (let i = 16; i >= 0; i--) {
    const a = -Math.PI / 2 + (i / 16) * Math.PI;
    p.push([Math.cos(a) * r + dx, Math.sin(a) * r]);
  }
  const sh = new THREE.Shape();
  p.forEach(([x, y], i) => (i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y)));
  sh.closePath();
  return new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false, curveSegments: 8 });
}

function buildCoach(options) {
  const { last = false, passenger = 'lady', windowIndex = 1 } = options;
  const g = new THREE.Group();
  const bodyMat = last ? MAT.plumLacquer : MAT.oxblood;
  const length = 1.1;
  const width = 0.43;
  const bodyY = 0.26;
  const bodyH = 0.34;

  // 底架
  const underMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.95, metalness: 0.2, envMapIntensity: 0.08 });
  const under = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, length * 0.98), underMat);
  under.position.set(0, 0.19, 0);
  under.castShadow = true;
  g.add(under);

  // 车身
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, length), bodyMat);
  body.position.set(0, bodyY + bodyH / 2 - 0.015, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // 下裙与腰线
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(width + 0.012, 0.09, length * 1.005), MAT.blackPaint);
  skirt.position.set(0, 0.275, 0);
  g.add(skirt);
  for (const side of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.007, length * 0.92), MAT.gold);
    line.position.set(side * (width / 2 + 0.003), 0.555, 0);
    g.add(line);
    const line2 = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, length * 0.92), MAT.brassAged);
    line2.position.set(side * (width / 2 + 0.003), 0.335, 0);
    g.add(line2);
    // 车门框
    for (const dz of [-0.475, 0.475]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.26, 0.16), MAT.oxbloodDeep);
      door.position.set(side * (width / 2 + 0.002), 0.45, dz);
      g.add(door);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.008, 5, 4), MAT.brass);
      knob.position.set(side * (width / 2 + 0.008), 0.44, dz + (dz > 0 ? -0.05 : 0.05));
      g.add(knob);
    }
  }

  // 车顶
  const coachRoofMat = new THREE.MeshStandardMaterial({
    color: last ? 0x262029 : 0x2e2830,
    roughness: 0.82,
    metalness: 0.05,
    envMapIntensity: 0.14,
  });
  const roof = new THREE.Mesh(roofGeometry(length, width + 0.03, 0.17), coachRoofMat);
  roof.position.set(0, 0.59, 0);
  roof.castShadow = true;
  g.add(roof);
  // 车顶通风器
  for (const dz of [-0.3, 0.3]) {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.035, 8), MAT.brassAged);
    vent.position.set(0, 0.78, dz);
    g.add(vent);
  }

  // 车窗与乘客
  const panes = [];
  const silhouettes = [];
  const paleMat = FY.windowPale.clone();
  paleMat.color = PALE_COLOR.clone();
  const warmMat = FY.windowWarm.clone();
  warmMat.color = WARM_COLOR.clone().multiplyScalar(last ? 0.82 : 1);
  const paleWindow = last ? 2 : -1;

  const windowZ = [-0.31, 0, 0.31];
  for (const side of [-1, 1]) {
    for (let wi = 0; wi < 3; wi++) {
      const z = windowZ[wi];
      const paneMat = wi === paleWindow ? paleMat : warmMat;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.172, 0.198), paneMat);
      pane.position.set(side * (width / 2 + 0.002), 0.47, z);
      pane.rotation.y = (side * Math.PI) / 2;
      g.add(pane);
      pane.userData.noMerge = true;
      panes.push({ mesh: pane, side, wi, mat: paneMat, z });

      // 窗框
      const frameMat = MAT.brassAged;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.202), frameMat);
      top.position.set(side * (width / 2 + 0.006), 0.566, z);
      g.add(top);
      const bottom = top.clone();
      bottom.position.y = 0.374;
      g.add(bottom);
      for (const dz of [-0.086, 0.086]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.216, 0.008), frameMat);
        post.position.set(side * (width / 2 + 0.006), 0.47, z + dz);
        g.add(post);
      }
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.176), frameMat);
      mullion.position.set(side * (width / 2 + 0.006), 0.47, z);
      g.add(mullion);

      if (wi === windowIndex && passenger) {
        const silMat = new THREE.MeshBasicMaterial({
          map: PASSENGER_TEX[passenger],
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          color: 0xffffff,
          side: THREE.DoubleSide,
        });
        const sil = new THREE.Mesh(new THREE.PlaneGeometry(0.162, 0.188), silMat);
        sil.position.set(side * (width / 2 + 0.008), 0.472, z);
        sil.rotation.y = (side * Math.PI) / 2;
        sil.userData.noMerge = true;
        g.add(sil);
        silhouettes.push(sil);
      }
    }
  }

  // 最后一节车厢：月徽 + 幽灵倒影
  let ghostPlane = null;
  if (last) {
    for (const side of [-1, 1]) {
      const moon = new THREE.Mesh(new THREE.CircleGeometry(0.042, 20), MAT.brass);
      moon.position.set(side * (width / 2 + 0.004), 0.33, 0.43);
      moon.rotation.y = (side * Math.PI) / 2;
      g.add(moon);
      const bite = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), last ? MAT.plumLacquer : MAT.oxblood);
      bite.position.set(side * (width / 2 + 0.008), 0.34, 0.438);
      bite.rotation.y = (side * Math.PI) / 2;
      g.add(bite);
    }
    // 苍白车窗上的淡淡倒影
    const ghostMat = FY.ghost.clone();
    ghostMat.map = new THREE.CanvasTexture(
      (() => {
        const { canvas, ctx } = makeCanvas(128, 128);
        const grd = ctx.createRadialGradient(64, 54, 4, 64, 58, 44);
        grd.addColorStop(0, 'rgba(225,238,232,0.9)');
        grd.addColorStop(0.55, 'rgba(200,220,218,0.35)');
        grd.addColorStop(1, 'rgba(200,220,218,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.ellipse(64, 62, 32, 42, 0, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = 'rgba(24,32,34,0.45)';
        ctx.beginPath();
        ctx.arc(52, 54, 3, 0, TWO_PI);
        ctx.arc(76, 54, 3, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = 'rgba(30,40,40,0.3)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(56, 76);
        ctx.quadraticCurveTo(64, 80, 72, 76);
        ctx.stroke();
        return canvas;
      })()
    );
    ghostMat.map.colorSpace = THREE.SRGBColorSpace;
    ghostMat.opacity = 0;
    ghostPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.16), ghostMat);
    ghostPlane.userData.noMerge = true;
    ghostPlane.position.set(width / 2 + 0.018, 0.47, windowZ[2]);
    ghostPlane.renderOrder = 4;
    ghostPlane.rotation.y = Math.PI / 2;
    g.add(ghostPlane);
    const ghostPlane2 = ghostPlane.clone();
    ghostPlane2.position.x = -width / 2 - 0.018;
    ghostPlane2.renderOrder = 4;
    ghostPlane2.rotation.y = -Math.PI / 2;
    ghostPlane2.userData.noMerge = true;
    g.add(ghostPlane2);
  }

  // 转向架与车轮
  const wheelGroups = [];
  for (const bz of [-0.33, 0.33]) {
    const bogie = new THREE.Group();
    bogie.position.set(0, 0.0, bz);
    bogie.userData.noMerge = true;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.07, 0.28), MAT.ironRough);
    frame.position.y = 0.02;
    bogie.add(frame);
    for (const ax of [-0.09, 0.09]) {
      for (const side of [-1, 1]) {
        const w = wheelMesh(0.058, 0.03, MAT.iron, 5, false);
        w.position.set(side * 0.195, 0.058, ax);
        bogie.add(w);
        wheelGroups.push({ wheel: w, r: 0.058 });
      }
    }
    g.add(bogie);
  }

  // 车厢连接器与端台
  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.05), MAT.ironRough);
    beam.position.set(0, 0.18, side * (length / 2 + 0.02));
    g.add(beam);
    for (const x of [-0.12, 0.12]) {
      const buf = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.04, 8), MAT.iron);
      buf.rotation.x = Math.PI / 2;
      buf.position.set(x, 0.2, side * (length / 2 + 0.045));
      g.add(buf);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.012, 0.012), MAT.brassAged);
    rail.position.set(0, 0.58, side * (length / 2 - 0.005));
    g.add(rail);
  }
  // 端台与门灯
  for (const side of [-1, 1]) {
    const endMat = last ? MAT.plumLacquer : MAT.oxbloodDeep;
    const end = new THREE.Mesh(new THREE.BoxGeometry(width - 0.02, 0.26, 0.02), endMat);
    end.position.set(0, 0.44, side * (length / 2 + 0.001));
    g.add(end);
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.6, 0.3), toneMapped: false });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), lampMat);
    lamp.position.set(0.14, 0.52, side * (length / 2 + 0.012));
    g.add(lamp);
  }

  // 尾部车灯
  const tailLamp = new THREE.Group();
  if (last) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.78, 0.42), toneMapped: false })
    );
    lamp.position.set(0.12, 0.4, 0.575);
    tailLamp.add(lamp);
    g.add(tailLamp);
  }

  mergeStatic(g, { minCount: 2 });
  return {
    group: g,
    panes,
    paleMat,
    warmMat,
    silhouettes,
    wheelGroups,
    ghostPlane,
    tailLamp,
    last,
    length,
  };
}

export class Train {
  constructor(scene, track) {
    this.track = track;
    this.root = new THREE.Group();
    this.root.name = 'train';
    scene.add(this.root);
    this.v = track.length / 12;
    this.headStart = 1.55;

    const locoBuilt = buildLoco();
    this.loco = new THREE.Group();
    this.loco.add(locoBuilt.group);
    locoBuilt.group.scale.setScalar(1.08);
    this.locoParts = locoBuilt;
    this.root.add(this.loco);

    this.cars = [];
    const carDefs = [
      { offset: 1.98, passenger: 'lady', windowIndex: 1 },
      { offset: 3.24, passenger: 'man', windowIndex: 2 },
      { offset: 4.50, passenger: 'child', windowIndex: 0, last: true },
    ];
    for (const d of carDefs) {
      const built = buildCoach(d);
      const group = new THREE.Group();
      built.group.scale.setScalar(1.06);
      group.add(built.group);
      this.root.add(group);
      this.cars.push({ ...built, group, offset: d.offset, half: 0.56, hidden: false });
    }

    // 温和的车厢内光溢出
    this.spill = new THREE.PointLight(0xffb264, 3.4, 2.6, 2);
    this.root.add(this.spill);
    this.paleSpill = new THREE.PointLight(0xbfd9df, 0.9, 1.3, 2);
    this.root.add(this.paleSpill);

    // 状态
    this.passengerAVisible = true;
    this.watcherVisible = false;
    this.lastLightLevel = 1;
    this.ghostOpacity = 0;
    this.smokeEnabled = true;
    this.hidden = false;
  }

  setPassengerA(visible) {
    if (this.passengerAVisible === visible) return;
    this.passengerAVisible = visible;
    const car = this.cars[0];
    car.silhouettes.forEach((s) => (s.visible = visible));
  }

  setWatcher(visible) {
    if (this.watcherVisible === visible) return;
    this.watcherVisible = visible;
    const car = this.cars[2];
    if (visible) {
      if (!car.watcherMeshes) {
        const group = [];
        for (const side of [-1, 1]) {
          const mat = new THREE.MeshBasicMaterial({
            map: PASSENGER_TEX.watcher,
            transparent: true,
            depthWrite: false,
            toneMapped: false,
            side: THREE.DoubleSide,
          });
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.17), mat);
          mesh.position.set(side * (0.226), 0.472, 0.31);
          mesh.renderOrder = 3;
          mesh.rotation.y = (side * Math.PI) / 2;
          car.group.children[0].add(mesh);
          group.push(mesh);
        }
        car.watcherMeshes = group;
      }
      car.watcherMeshes.forEach((m) => (m.visible = true));
      if (car.watcherBackMeshes) car.watcherBackMeshes.forEach((m) => (m.visible = false));
    } else if (car.watcherMeshes) {
      car.watcherMeshes.forEach((m) => (m.visible = false));
    }
  }

  setWatcherTurned(turned) {
    const car = this.cars[2];
    if (!car.watcherMeshes) return;
    if (turned && !car.watcherBackMeshes) {
      const list = [];
      for (const side of [-1, 1]) {
        const mat = new THREE.MeshBasicMaterial({
          map: PASSENGER_TEX.watcherBack,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.17), mat);
        mesh.position.set(side * (0.226), 0.472, 0.31);
        mesh.rotation.y = (side * Math.PI) / 2;
        mesh.renderOrder = 3;
        car.group.children[0].add(mesh);
        list.push(mesh);
      }
      car.watcherBackMeshes = list;
    }
    if (car.watcherBackMeshes) {
      car.watcherBackMeshes.forEach((m) => (m.visible = turned && this.watcherVisible));
      car.watcherMeshes.forEach((m) => (m.visible = !turned && this.watcherVisible));
    }
  }

  setGhostReflection(opacity) {
    this.ghostOpacity = opacity;
    if (this.cars[2].ghostPlane) this.cars[2].ghostPlane.material.opacity = opacity;
  }

  setLastLights(level) {
    this.lastLightLevel = level;
    const car = this.cars[2];
    const warm = car.warmMat;
    warm.color.copy(WARM_COLOR).multiplyScalar(level);
    const pale = car.paleMat;
    const paleLevel = Math.max(0.38, level);
    pale.color.copy(PALE_COLOR).multiplyScalar(paleLevel);
    this.paleSpill.intensity = 0.9 * paleLevel;
  }

  getHeadS(time, playing = true) {
    return this.headStart + this.v * time;
  }

  update(time, dt) {
    const headS = this.getHeadS(time);
    const track = this.track;

    const place = (group, s, centerOffset = 0) => {
      const p = track.pointAt(s);
      const tan = track.tangentAt(s);
      group.position.set(p.x, WORLD.railTop, p.z);
      group.rotation.y = Math.atan2(tan.x, tan.z);
    };

    place(this.loco, headS - 0.72);
    const sLoco = headS - 0.72;
    const locoHidden = track.isCarHidden(sLoco, 0.72);
    this.loco.visible = !locoHidden;

    // 连杆与轮子
    const wheelAngle = (headS - this.headStart) / 0.115;
    const phase = wheelAngle;
    for (const d of this.locoParts.drivers) {
      d.wheel.rotation.x = wheelAngle + (d.r > 0.1 ? 0 : Math.PI * 0.4);
    }
    for (const r of this.locoParts.rods) {
      const crankY = Math.sin(phase) * 0.06;
      r.mesh.position.y = 0.15 + crankY;
      r.mesh.position.z = -0.1 + Math.cos(phase) * 0.012;
    }
    if (this.locoParts.fireGlow && this.locoParts.fireGlow.material) {
      this.locoParts.fireGlow.material.opacity = 0.55 + 0.2 * Math.sin(time * 3.1);
    }
    this.locoParts.fire.material.color.setRGB(1.4 + 0.25 * Math.sin(time * 11), 0.52, 0.14);

    for (const car of this.cars) {
      const s = headS - car.offset;
      place(car.group, s);
      const hidden = track.isCarHidden(s, car.half);
      car.hidden = hidden;
      car.group.visible = !hidden;
      const carWheel = (headS - this.headStart) / 0.058;
      for (const w of car.wheelGroups) w.wheel.rotation.x = carWheel;
    }

    const midS = headS - 1.9;
    const midP = track.pointAt(midS);
    this.spill.position.set(midP.x, WORLD.railTop + 0.08, midP.z);
    this.spill.intensity = 2.2 * (track.isCarHidden(midS, 0.8) ? 0.15 : 1);

    const lastS = headS - 4.5;
    const lastP = track.pointAt(lastS);
    this.paleSpill.position.set(lastP.x, WORLD.railTop + 0.5, lastP.z);
    this.paleSpill.intensity = 0.9 * Math.max(0.35, this.lastLightLevel) * (track.isCarHidden(lastS, 0.6) ? 0.1 : 1);

    this.glowLevel = this.lastLightLevel;
    if (this.ghostOpacity > 0) {
      const flick = 0.92 + 0.08 * Math.sin(time * 2.2);
      this.cars[2].ghostPlane.material.opacity = this.ghostOpacity * flick;
    }
  }

  getStackWorld(target = new THREE.Vector3()) {
    this.loco.updateWorldMatrix(true, false);
    return this.loco.localToWorld(target.copy(this.locoParts.stack));
  }

  getLocoWorld(target = new THREE.Vector3()) {
    return this.loco.getWorldPosition(target);
  }

  getCarCenter(index, target = new THREE.Vector3()) {
    return this.cars[index].group.getWorldPosition(target);
  }

  get lastCar() {
    return this.cars[2];
  }
}
