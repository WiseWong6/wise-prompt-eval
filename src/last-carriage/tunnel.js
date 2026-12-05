/* 最后一节车厢 · 林间隧道、石砌洞口与长满常春藤的山坡 */
import * as THREE from 'three';
import { MAT } from './materials.js';
import { makeRng, shadowDisc, tubeAlong, makeCanvas } from './utils.js';
import { createCarvedPumpkin } from './pumpkins.js';
import { addLantern, addCobweb, makeGlowSprite } from './props.js';

const TAU = Math.PI * 2;

function portalWall(width = 2.5, height = 2.1, opening = 1.08, archTop = 1.55, depth = 0.34) {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const ow = opening / 2;
  const spring = archTop - ow;
  shape.moveTo(-hw, 0);
  shape.lineTo(-ow, 0);
  shape.lineTo(-ow, spring);
  shape.absarc(0, spring, ow, Math.PI, 0, true);
  shape.lineTo(ow, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth);
  return { geo, hw, ow, spring, springY: spring };
}

function addPortal(scene, track, s, opts = {}) {
  const { grand = false, name = 'portal' } = opts;
  const { pos, tangent } = track.sample(s);
  const group = new THREE.Group();
  group.name = name;
  group.position.set(pos.x, 0, pos.z);
  const outward = grand ? tangent.clone() : tangent.clone().multiplyScalar(-1);
  group.rotation.y = Math.atan2(outward.x, outward.z);

  const wall = portalWall(2.6, 2.15, 1.12, 1.5, 0.38);
  const portalMat = MAT.stoneCold.clone();
  portalMat.color = new THREE.Color(0x9a8d76);
  portalMat.roughness = 0.95;
  portalMat.envMapIntensity = 0.12;
  const wallMesh = new THREE.Mesh(wall.geo, portalMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  group.add(wallMesh);

  // 拱券石
  const ringMat = MAT.wetStone;
  const rng = makeRng(grand ? 71 : 72);
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI - (i / 10) * Math.PI;
      const x = Math.cos(a) * (wall.ow + 0.09);
      const y = wall.springY + Math.sin(a) * (wall.ow + 0.09);
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.1), ringMat);
      stone.position.set(x, y, 0.03);
      stone.rotation.z = a - Math.PI / 2;
      stone.castShadow = true;
      group.add(stone);
    }
  }
  const key = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.26, 0.13), MAT.wetStone);
  key.position.set(0, wall.springY + wall.ow + 0.11, 0.04);
  group.add(key);

  // 檐口与压顶
  const corniceMat = portalMat.clone();
  corniceMat.color = new THREE.Color(0x494236);
  corniceMat.roughness = 0.98;
  corniceMat.envMapIntensity = 0.05;
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.1, 0.52), corniceMat);
  cornice.position.set(0, 2.13, -0.14);
  cornice.castShadow = true;
  group.add(cornice);
  const archLamp = new THREE.PointLight(0xffb771, 2.6, 2.6, 2);
  archLamp.position.set(0, 2.4, 0.9);
  group.add(archLamp);
  // 铁牌
  const plaqueTex = (() => {
    const { canvas, ctx } = makeCanvas(256, 64);
    ctx.fillStyle = '#1b1a16';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#c9ab6a';
    ctx.font = '600 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A. D. 1893', 128, 34);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.13),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.6, metalness: 0.5 })
  );
  plaque.position.set(0, 1.94, 0.045);
  group.add(plaque);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.05, 0.46), corniceMat);
  cap.position.set(0, 2.2, -0.14);
  group.add(cap);
  // 两侧扶壁
  for (const sx of [-1, 1]) {
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.9, 0.56), MAT.stoneCold);
    butt.position.set(sx * 1.3, 0.9, -0.06);
    butt.rotation.y = sx * 0.12;
    butt.castShadow = true;
    group.add(butt);
    const capB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.64), MAT.wetStone);
    capB.position.set(sx * 1.3, 1.86, -0.06);
    group.add(capB);
  }
  // 旧铁徽饰（月牙）
  if (grand) {
    const crest = new THREE.Group();
    crest.position.set(0, 1.78, 0.05);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 5, 20), MAT.iron);
    crest.add(ring);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), MAT.brassAged);
    moon.position.z = 0.02;
    crest.add(moon);
    const bite = new THREE.Mesh(new THREE.CircleGeometry(0.084, 16), MAT.stoneCold);
    bite.position.set(0.045, 0.015, 0.03);
    crest.add(bite);
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.11, 4), MAT.iron);
      const a = (i / 4) * TAU + Math.PI / 4;
      spike.position.set(Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0);
      spike.rotation.z = -a + Math.PI / 2;
      crest.add(spike);
    }
    group.add(crest);
  }
  // 两侧石阶（检修道）
  const steps = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.26), MAT.stoneCold);
    st.position.set(0.82 + i * 0.09, 0.1 + i * 0.11, 0.28 + i * 0.15);
    st.rotation.y = 0.2;
    st.castShadow = true;
    st.receiveShadow = true;
    steps.add(st);
  }
  group.add(steps);
  // 台阶边的小南瓜灯（只在大洞口）
  if (grand) {
    const pk = createCarvedPumpkin(0.115, 'sly', 77, 0.6);
    pk.group.position.set(0.70, 0.24, 0.36);
    pk.group.rotation.y = 1.1;
    group.add(pk.group);
    const pk2 = createCarvedPumpkin(0.085, 'o', 78, 0.5);
    pk2.group.position.set(0.98, 0.46, 0.62);
    pk2.group.rotation.y = 1.35;
    group.add(pk2.group);
  }
  // 蜘蛛网
  addCobweb(group, { x: -0.86, y: 1.84, z: 0.12, size: 0.32, rotationY: 0, opacity: 0.16 });
  scene.add(group);
  return { group, wall, outward, pos, tangent, s };
}

function addIvy(parent, origin, opts = {}) {
  const { radius = 0.5, count = 26, rng = makeRng(3), side = 1 } = opts;
  const ivyTex = (() => {
    const { canvas, ctx } = makeCanvas(64, 64);
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(32, 4);
    ctx.bezierCurveTo(55, 16, 58, 40, 32, 60);
    ctx.bezierCurveTo(6, 40, 9, 16, 32, 4);
    ctx.fill();
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const leafMat = new THREE.MeshStandardMaterial({
    map: ivyTex,
    alphaTest: 0.45,
    color: 0x2e3d22,
    roughness: 0.9,
    side: THREE.DoubleSide,
    envMapIntensity: 0.12,
  });
  const geo = new THREE.PlaneGeometry(0.062, 0.075);
  const inst = new THREE.InstancedMesh(geo, leafMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = Math.PI * 0.35 + rng() * Math.PI * 1.3;
    const r = radius * (0.55 + rng() * 0.55);
    const y = 0.55 + rng() * 1.35;
    dummy.position.set(origin.x + Math.cos(a) * r * side, y, origin.z + 0.16 + rng() * 0.04);
    dummy.rotation.set(0, 0, rng() * TAU);
    dummy.scale.set(0.8, 1, 1);
    const sc = 0.7 + rng() * 1.6;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  parent.add(inst);
  // 藤蔓
  const pts = [];
  for (let i = 0; i < 8; i++) {
    pts.push(new THREE.Vector3(origin.x + Math.sin(i * 0.8) * 0.12, 1.9 - i * 0.2, origin.z + 0.06));
  }
  const vine = new THREE.Mesh(tubeAlong(pts, 0.008, 4, false), MAT.mossDark);
  parent.add(vine);
}

export function createTunnel(scene, track, groundAt) {
  const group = new THREE.Group();
  group.name = 'tunnel';
  scene.add(group);
  const rng = makeRng(3301);

  const grand = addPortal(group, track, track.sGrandPortal + 0.12, { grand: true, name: 'grand-portal' });
  const back = addPortal(group, track, track.sBackPortal - 0.12, { grand: false, name: 'back-portal' });

  // 内壁与顶：把列车藏进黑暗里
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x050506,
    roughness: 0.98,
    metalness: 0,
    envMapIntensity: 0.02,
  });
  const s0 = track.sBackPortal - 0.4;
  const s1 = track.sGrandPortal + 0.4;
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const s = s0 + (i / steps) * (s1 - s0);
    const { pos, tangent, normal } = track.sample(s);
    const yaw = Math.atan2(tangent.x, tangent.z);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.6, ((s1 - s0) / steps) * 1.1), innerMat);
      wall.position.set(pos.x + normal.x * side * 0.64, 0.8, pos.z + normal.z * side * 0.64);
      wall.rotation.y = yaw;
      group.add(wall);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, ((s1 - s0) / steps) * 1.1), innerMat);
    roof.position.set(pos.x, 1.62, pos.z);
    roof.rotation.y = yaw;
    group.add(roof);
  }

  // ---- 山体 ----
  const hill = new THREE.Group();
  hill.name = 'hill';
  group.add(hill);
  const moundMat = new THREE.MeshStandardMaterial({
    map: MAT.rock.map || null,
    color: 0x565039,
    roughness: 0.95,
    metalness: 0.02,
    envMapIntensity: 0.25,
  });
  const turfMat = new THREE.MeshStandardMaterial({
    color: 0x303724,
    roughness: 0.96,
    envMapIntensity: 0.18,
  });
  const makeMound = (x, z, rx, ry, rz, mat, seed) => {
    const geo = new THREE.SphereGeometry(1, 18, 14);
    const mr = makeRng(seed);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i);
      const n = 0.82 + 0.28 * mr();
      v.multiplyScalar(n);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, groundAt(x, z) + ry * 0.25, z);
    mesh.scale.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hill.add(mesh);
    return mesh;
  };
  makeMound(3.35, -3.0, 2.1, 1.9, 1.75, moundMat, 10);
  makeMound(4.55, -3.25, 1.45, 1.45, 1.3, turfMat, 11);
  makeMound(2.05, -4.0, 1.55, 1.7, 1.25, turfMat, 12);
  makeMound(5.25, -1.95, 0.85, 1.05, 0.8, moundMat, 13);
  makeMound(2.6, -2.05, 1.15, 1.05, 0.85, turfMat, 14);
  makeMound(3.8, -4.1, 1.2, 1.55, 1.15, moundMat, 15);

  // 前景岩石与断木
  const rockGeo = new THREE.DodecahedronGeometry(0.22, 0);
  const rocks = new THREE.InstancedMesh(rockGeo, MAT.rock, 34);
  const dummy = new THREE.Object3D();
  const rockSpots = [
    [2.05, -2.05, 0.8], [2.3, -1.85, 0.5], [5.55, -2.2, 0.9], [5.2, -1.15, 0.6],
    [3.2, -0.9, 0.35], [2.0, -3.0, 0.9], [5.6, -0.2, 0.7], [3.9, -3.9, 0.8],
  ];
  for (let i = 0; i < 34; i++) {
    const spot = rockSpots[i % rockSpots.length];
    const x = spot[0] + (rng() - 0.5) * spot[2];
    const z = spot[1] + (rng() - 0.5) * spot[2];
    dummy.position.set(x, groundAt(x, z) + 0.05, z);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    const sc = 0.6 + rng() * 1.8;
    dummy.scale.set(sc, sc * 0.7, sc * 0.9);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  hill.add(rocks);

  // 树根攀住洞口
  for (let i = 0; i < 4; i++) {
    const s = track.sGrandPortal + 0.1;
    const { pos, normal } = track.sample(s);
    const pts = [];
    for (let j = 0; j < 5; j++) {
      pts.push(
        new THREE.Vector3(
          pos.x + normal.x * (i - 1.5) * 0.32 + Math.sin(j * 1.2 + i) * 0.06,
          2.15 - j * 0.24,
          pos.z + normal.z * (i - 1.5) * 0.32 + 0.18
        )
      );
    }
    const root = new THREE.Mesh(tubeAlong(pts, 0.018, 4, false), MAT.bark);
    group.add(root);
  }
  // 洞口常春藤
  addIvy(group, { x: grand.pos.x, z: grand.pos.z }, { radius: 0.9, count: 40, rng, side: 1 });

  // 两盏门口小灯
  const sGrand = track.sGrandPortal;
  const p = track.pointAt(sGrand);
  const face = track.tangentAt(sGrand);
  const lampPos = new THREE.Vector3(p.x + face.x * 0.55 - face.z * 1.05, 0, p.z + face.z * 0.55 + face.x * 1.05);
  addLantern(group, {
    x: lampPos.x,
    y: groundAt(lampPos.x, lampPos.z) + 1.1,
    z: lampPos.z,
    scale: 0.75,
    hanging: false,
    light: false,
  });
  const portalLight = new THREE.PointLight(0xffa45c, 5.2, 3.2, 2);
  portalLight.position.set(lampPos.x, groundAt(lampPos.x, lampPos.z) + 1.25, lampPos.z);
  scene.add(portalLight);
  const portalHalo = makeGlowSprite(0xffb06a, 1.7, 0.4);
  portalHalo.position.set(lampPos.x, groundAt(lampPos.x, lampPos.z) + 1.25, lampPos.z);
  scene.add(portalHalo);
  const portalInner = new THREE.PointLight(0xff9c50, 1.1, 1.4, 2);
  const inP = track.pointAt(sGrand - 0.55);
  portalInner.position.set(inP.x, 1.05, inP.z);
  scene.add(portalInner);
  // 洞口另一侧的灯与石阶上的南瓜已经由门内暖光托底
  const farP = track.pointAt(sGrand);
  const farTan = track.tangentAt(sGrand);
  const farPos = new THREE.Vector3(farP.x + farTan.x * 0.5 + farTan.z * 0.85, 0, farP.z + farTan.z * 0.5 - farTan.x * 0.85);
  addLantern(group, { x: farPos.x, y: groundAt(farPos.x, farPos.z) + 1.05, z: farPos.z, scale: 0.65, hanging: false, light: false });


  // 山脚阴影
  const sh = shadowDisc(3.6, 0.24);
  sh.position.set(3.7, groundAt(3.7, -2.4) + 0.01, -2.4);
  group.add(sh);

  return {
    group,
    grand,
    back,
    hill,
    portalLight,
    isInside(s) {
      return track.isInsideTunnel(s, 0);
    },
  };
}
