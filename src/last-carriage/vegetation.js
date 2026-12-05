/* 最后一节车厢 · 有分叉轮廓的树、稀疏铜色叶簇、地被落叶与蕨类 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT } from './materials.js';
import { leafTexture } from './utils.js';
import { makeRng } from './utils.js';

const UP = new THREE.Vector3(0, 1, 0);
const LEAF_TEX = leafTexture();
const LEAF_COLORS = [
  new THREE.Color(0xb56a32),
  new THREE.Color(0x8f3b21),
  new THREE.Color(0xc68a42),
  new THREE.Color(0x6e4526),
  new THREE.Color(0xa14a22),
];

function branchGeometry(segments, leaves, start, dir, length, radius, depth, rng, leafiness) {
  const end = start.clone().addScaledVector(dir, length);
  const geo = new THREE.CylinderGeometry(Math.max(0.006, radius * 0.62), Math.max(0.008, radius), length, 6, 1);
  geo.translate(0, length / 2, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir);
  const m = new THREE.Matrix4().compose(start, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(m);
  segments.push(geo);
  if (depth <= 0 || length < 0.08) {
    if (rng() < leafiness) {
      const count = 1 + Math.floor(rng() * 3);
      for (let i = 0; i < count; i++) {
        leaves.push({
          position: end.clone().add(new THREE.Vector3((rng() - 0.5) * 0.22, (rng() - 0.2) * 0.18, (rng() - 0.5) * 0.22)),
          scale: 0.8 + rng() * 1.0,
          color: LEAF_COLORS[Math.floor(rng() * LEAF_COLORS.length)],
          rot: new THREE.Euler(rng() * 3, rng() * 6, rng() * 3),
        });
      }
    }
    return;
  }
  const forks = depth === 2 ? 3 : 2;
  for (let i = 0; i < forks; i++) {
    const a = rng() * Math.PI * 2;
    const spread = 0.4 + rng() * 0.5;
    const nd = dir
      .clone()
      .multiplyScalar(0.7)
      .add(new THREE.Vector3(Math.cos(a) * spread, 0.55 + rng() * 0.35, Math.sin(a) * spread))
      .normalize();
    branchGeometry(segments, leaves, end, nd, length * (0.58 + rng() * 0.22), radius * 0.62, depth - 1, rng, leafiness);
  }
  if (rng() < 0.5) {
    leaves.push({
      position: end.clone(),
      scale: 0.6 + rng(),
      color: LEAF_COLORS[Math.floor(rng() * LEAF_COLORS.length)],
      rot: new THREE.Euler(rng() * 3, rng() * 6, rng() * 3),
    });
  }
}

export function createVegetation(scene, groundAt, opts = {}) {
  const group = new THREE.Group();
  group.name = 'vegetation';
  scene.add(group);
  const rng = makeRng(6612);
  const leafSpots = [];
  const treeMeshes = [];

  const trees = [
    { x: -1.75, z: 0.15, h: 2.25, seed: 10, leafiness: 0.72, lean: -0.05, big: true },
    { x: -6.55, z: 4.15, h: 1.65, seed: 21, leafiness: 0.24, lean: 0.16, bare: true },
    { x: 5.95, z: 4.25, h: 1.75, seed: 31, leafiness: 0.55, lean: -0.12 },
    { x: -4.95, z: -3.45, h: 1.6, seed: 42, leafiness: 0.5, lean: 0.05 },
    { x: 1.95, z: -3.2, h: 1.55, seed: 53, leafiness: 0.62, lean: -0.1 },
    { x: 5.85, z: -4.4, h: 1.9, seed: 64, leafiness: 0.55, lean: 0.1 },
    { x: 2.0, z: -4.55, h: 1.75, seed: 75, leafiness: 0.45, lean: -0.08 },
    { x: -5.95, z: -2.25, h: 1.35, seed: 86, leafiness: 0.42, lean: 0.12 },
    { x: 3.9, z: 4.75, h: 1.15, seed: 97, leafiness: 0.5, lean: 0.07 },
    { x: 3.35, z: -2.85, h: 1.9, seed: 118, leafiness: 0.72, lean: 0.1, elev: 2.2 },
    { x: 4.85, z: -3.0, h: 1.7, seed: 129, leafiness: 0.6, lean: -0.12, elev: 1.8 },
    { x: 2.6, z: -3.3, h: 1.5, seed: 140, leafiness: 0.52, lean: 0.08, elev: 1.5 },
  ];

  for (const t of trees) {
    const gy = groundAt(t.x, t.z) + (t.elev || 0);
    const treeRng = makeRng(t.seed * 977 + 3);
    const segments = [];
    const start = new THREE.Vector3(t.x, gy - 0.02, t.z);
    const dir = new THREE.Vector3(Math.sin(t.lean), 1, 0.04 * (treeRng() - 0.5)).normalize();
    const trunkH = t.h * (t.big ? 0.5 : 0.56);
    const trunkR = t.h * (t.big ? 0.032 : 0.027);
    // 树干
    const trunkSegs = 3;
    let p = start.clone();
    let d = dir.clone();
    for (let i = 0; i < trunkSegs; i++) {
      const len = trunkH / trunkSegs;
      const geo = new THREE.CylinderGeometry(trunkR * (0.82 - i * 0.14), trunkR * (1 - i * 0.16), len, 7, 1);
      geo.translate(0, len / 2, 0);
      const quat = new THREE.Quaternion().setFromUnitVectors(UP, d);
      geo.applyMatrix4(new THREE.Matrix4().compose(p, quat, new THREE.Vector3(1, 1, 1)));
      segments.push(geo);
      p.addScaledVector(d, len);
      d = d
        .clone()
        .add(new THREE.Vector3((treeRng() - 0.5) * 0.16, 0, (treeRng() - 0.5) * 0.16))
        .normalize();
    }
    // 主枝
    const mainCount = t.big ? 5 : 4;
    for (let i = 0; i < mainCount; i++) {
      const a = (i / mainCount) * Math.PI * 2 + treeRng() * 0.7;
      const bd = new THREE.Vector3(Math.cos(a) * 0.55, 0.72 + treeRng() * 0.3, Math.sin(a) * 0.55).normalize();
      branchGeometry(
        segments,
        leafSpots,
        p.clone().add(new THREE.Vector3(0, (treeRng() - 0.5) * 0.1, 0)),
        bd,
        t.h * (0.28 + treeRng() * 0.12),
        trunkR * 0.42,
        t.bare ? 1 : 2,
        treeRng,
        t.leafiness
      );
    }
    // 根部
    for (let i = 0; i < (t.big ? 5 : 3); i++) {
      const a = (i / 5) * Math.PI * 2;
      const root = new THREE.CylinderGeometry(0.012, trunkR * 0.55, 0.18, 5);
      root.translate(0, 0.09, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a) * 0.7, 0.25, Math.sin(a) * 0.7).normalize());
      root.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(t.x, gy + 0.03, t.z), q, new THREE.Vector3(1, 1, 1)));
      segments.push(root);
    }
    const merged = mergeGeometries(segments, false);
    const mesh = new THREE.Mesh(merged, MAT.bark);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    treeMeshes.push(mesh);
  }

  // 叶簇实例
  const leafGeo = new THREE.PlaneGeometry(0.1, 0.13);
  const leafMat = new THREE.MeshStandardMaterial({
    map: LEAF_TEX,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.3,
  });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafSpots.length);
  const dummy = new THREE.Object3D();
  leafSpots.forEach((l, i) => {
    dummy.position.copy(l.position);
    dummy.rotation.copy(l.rot);
    dummy.scale.setScalar(l.scale);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    leaves.setColorAt(i, l.color);
  });
  leaves.castShadow = false;
  leaves.receiveShadow = false;
  group.add(leaves);

  // 地被落叶：沿轨道、树根、南瓜与溪边
  const groundLeafGeo = new THREE.PlaneGeometry(0.085, 0.11);
  const groundCount = 760;
  const groundLeaves = new THREE.InstancedMesh(groundLeafGeo, leafMat, groundCount);
  for (let i = 0; i < groundCount; i++) {
    let x;
    let z;
    const kind = rng();
    if (kind < 0.34) {
      // 轨道两侧
      const s = rng() * 29.0704;
      const p = new THREE.Vector3();
      // 用近似的轨道点分布（此处通过 group 局部坐标无法拿曲线，改为沿项目已有形状散点）
      const a = rng() * Math.PI * 2;
      const rx = 3.85 + rng() * 1.4;
      const rz = 3.2 + rng() * 1.1;
      x = Math.cos(a) * rx - 0.3;
      z = Math.sin(a) * rz + 0.2;
    } else if (kind < 0.58) {
      x = -3.9 + rng() * 5.4;
      z = 3.6 + rng() * 1.6;
    } else if (kind < 0.8) {
      x = -6.2 + rng() * 7.4;
      z = -4.35 + rng() * 1.1;
    } else {
      x = -6.9 + rng() * 2.6;
      z = -2.5 + rng() * 6.6;
    }
    const y = groundAt(x, z) + 0.012 + rng() * 0.01;
    dummy.position.set(x, y, z);
    dummy.rotation.set(-Math.PI / 2 + (rng() - 0.5) * 0.35, rng() * 6.28, (rng() - 0.5) * 0.4);
    dummy.scale.setScalar(0.6 + rng() * 1.6);
    dummy.updateMatrix();
    groundLeaves.setMatrixAt(i, dummy.matrix);
    groundLeaves.setColorAt(i, LEAF_COLORS[Math.floor(rng() * LEAF_COLORS.length)]);
  }
  group.add(groundLeaves);

  // 山脚灌木
  const shrubMat = new THREE.MeshStandardMaterial({
    color: 0x415032,
    roughness: 0.95,
    envMapIntensity: 0.2,
  });
  const shrubCopper = new THREE.MeshStandardMaterial({ color: 0x7d4a2c, roughness: 0.9, envMapIntensity: 0.2 });
  for (let i = 0; i < 22; i++) {
    let x;
    let z;
    if (i < 12) {
      x = 2.1 + rng() * 3.6;
      z = -4.4 + rng() * 2.8;
    } else {
      x = -6.6 + rng() * 8.2;
      z = -4.6 + rng() * 1.2;
    }
    const r = 0.09 + rng() * 0.16;
    const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), i % 4 === 0 ? shrubCopper : shrubMat);
    shrub.position.set(x, groundAt(x, z) + r * 0.55, z);
    shrub.scale.set(1.3, 0.8, 1.1);
    shrub.castShadow = true;
    shrub.receiveShadow = true;
    group.add(shrub);
  }

  // 溪边芦苇
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x5b5b35, roughness: 0.9 });
  for (let i = 0; i < 18; i++) {
    const t = 0.2 + rng() * 0.6;
    const x = 5.0 + rng() * 1.2;
    const z = -3.2 + t * 7.2;
    const h = 0.18 + rng() * 0.25;
    const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, h, 4), reedMat);
    reed.position.set(x, groundAt(x, z) + h / 2, z);
    reed.rotation.z = (rng() - 0.5) * 0.2;
    group.add(reed);
    for (let j = 0; j < 2; j++) {
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.012, h * 0.5), reedMat);
      blade.position.set(x + (rng() - 0.5) * 0.04, groundAt(x, z) + h * 0.7, z + (rng() - 0.5) * 0.04);
      blade.rotation.set(0, rng() * 3, (rng() - 0.5) * 0.6);
      group.add(blade);
    }
  }

  // 三朵小蘑菇（手工感的小惊喜）
  const mushRng = makeRng(919);
  for (let i = 0; i < 6; i++) {
    const x = -5.2 + mushRng() * 2.2;
    const z = -3.9 + mushRng() * 1.3;
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.06, 6), MAT.wax);
    stem.position.y = 0.03;
    g.add(stem);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x8e3b2a, roughness: 0.7, envMapIntensity: 0.3 })
    );
    cap.position.y = 0.058;
    cap.scale.set(1, 0.6, 1);
    g.add(cap);
    g.position.set(x, groundAt(x, z), z);
    group.add(g);
  }

  // 山腰的蕨类
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x3d4c2c, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 26; i++) {
    const x = 2.0 + rng() * 3.8;
    const z = -4.2 + rng() * 2.4;
    const fern = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.16), fernMat);
      const a = (j / 5) * Math.PI * 2;
      frond.position.set(Math.cos(a) * 0.04, 0.08, Math.sin(a) * 0.04);
      frond.rotation.set(0.7, a, 0);
      fern.add(frond);
    }
    fern.position.set(x, groundAt(x, z), z);
    group.add(fern);
  }

  // 洞口附近的杂草与常春藤
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0x4a5432, roughness: 0.95, side: THREE.DoubleSide });
  for (let i = 0; i < 40; i++) {
    const x = 2.4 + rng() * 2.6;
    const z = -3.2 + rng() * 2.4;
    const h = 0.1 + rng() * 0.16;
    const tuft = new THREE.Mesh(new THREE.PlaneGeometry(0.02, h), tuftMat);
    tuft.position.set(x, groundAt(x, z) + h / 2, z);
    tuft.rotation.set(0, rng() * 3, (rng() - 0.5) * 0.5);
    group.add(tuft);
  }

  return { group, treeMeshes, leaves, groundLeaves };
}
