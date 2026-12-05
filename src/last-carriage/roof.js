/* 最后一节车厢 · 双坡屋顶（带弧度、可见瓦片层与山墙） */
import * as THREE from 'three';
import { MAT } from './materials.js';
import { makeRng } from './utils.js';

/**
 * 在局部坐标里造一个双坡屋顶：屋脊沿 X，向 ±Z 坡下。
 * ridge: 'x' | 'z' 决定屋脊方向（'z' 会把整体旋转 90°）。
 */
export function addGableRoof(parent, opts = {}) {
  const {
    x = 0,
    y = 0,
    z = 0,
    width = 2.0, // 屋脊方向跨度
    depth = 1.2, // 坡向跨度
    rise = 0.6,
    overhang = 0.14,
    ridge = 'x',
    material = MAT.slate,
    rows = 7,
    gableMaterial = MAT.plaster,
    gable = true,
    rot = 0,
    weather = 1,
  } = opts;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = ridge === 'z' ? Math.PI / 2 : 0;
  const W = ridge === 'z' ? depth : width;
  const D = ridge === 'z' ? width : depth;
  const halfD = D / 2 + overhang;
  const slopeLen = Math.hypot(halfD, rise);
  const angle = Math.atan2(rise, halfD);
  const rng = makeRng(Math.round(W * 1000 + D * 100 + rise * 10) + 7);

  // 两片带轻微弧度的坡面
  for (const side of [-1, 1]) {
    const segsX = 12;
    const segsZ = 8;
    const positions = [];
    const uvs = [];
    const idx = [];
    for (let j = 0; j <= segsZ; j++) {
      const t = j / segsZ;
      const zz = side * t * halfD;
      const yy = rise * Math.pow(1 - t, 1.08);
      for (let i = 0; i <= segsX; i++) {
        const xx = -W / 2 - overhang + (i / segsX) * (W + overhang * 2);
        const ridgeDip = 0.025 * Math.sin((i / segsX) * Math.PI) * Math.pow(t, 2);
        positions.push(xx, yy - ridgeDip, zz);
        uvs.push((i / segsX) * 2.0, t * 2.0);
      }
    }
    for (let j = 0; j < segsZ; j++) {
      for (let i = 0; i < segsX; i++) {
        const a = j * (segsX + 1) + i;
        const b = a + 1;
        const c = a + segsX + 1;
        const d = c + 1;
        if (side > 0) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const surfaceMat = material.clone();
    surfaceMat.side = THREE.DoubleSide;
    if (weather < 1) surfaceMat.color = surfaceMat.color.clone().multiplyScalar(weather);
    const mesh = new THREE.Mesh(geo, surfaceMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // 一层层看得见厚度的瓦（逐片，不是整条）
    if (rows > 0) {
      const cols = Math.max(8, Math.round(W / 0.11));
      const count = rows * cols;
      const shingleGeo = new THREE.BoxGeometry(0.105, 0.018, 0.088);
      const shade = new THREE.Color();
      const rowMat = material.clone();
      rowMat.color = material.color.clone().multiplyScalar(0.78);
      rowMat.roughness = 0.9;
      rowMat.metalness = 0.02;
      rowMat.envMapIntensity = 0.06;
      const inst = new THREE.InstancedMesh(shingleGeo, rowMat, count);
      const dummy = new THREE.Object3D();
      let n = 0;
      for (let r = 0; r < rows; r++) {
        const t = (r + 0.72) / (rows + 0.72);
        const yy = rise * Math.pow(1 - t, 1.08) + 0.02;
        const zz = side * t * halfD;
        for (let c = 0; c < cols; c++) {
          const xx = -W / 2 - overhang + (c + 0.5) * ((W + overhang * 2) / cols);
          dummy.position.set(xx, yy, zz);
          dummy.rotation.set(side * angle, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          inst.setMatrixAt(n, dummy.matrix);
          const v = 0.3 + rng() * 0.4;
          shade.setRGB(v, v * 1.02, v * 1.1);
          inst.setColorAt(n, shade);
          n++;
        }
      }
      inst.count = n;
      inst.castShadow = true;
      inst.receiveShadow = true;
      group.add(inst);
    }
  }

  // 山墙三角
  if (gable) {
    for (const sx of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(-D / 2, 0);
      shape.lineTo(D / 2, 0);
      shape.lineTo(0, rise);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);
      geo.translate(sx * (W / 2) - (sx > 0 ? 0 : 0.045), 0, 0);
      const mesh = new THREE.Mesh(geo, gableMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      for (const side of [-1, 1]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.075, slopeLen + 0.04), MAT.wood);
        board.position.set(sx * (W / 2 + 0.02), rise / 2, side * (halfD / 2));
        board.rotation.x = side * angle;
        board.castShadow = true;
        group.add(board);
      }
    }
  }

  // 檐口封板
  for (const side of [-1, 1]) {
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(W + overhang * 2 + 0.04, 0.07, 0.035), MAT.soot);
    fascia.position.set(0, 0.02, side * halfD);
    fascia.castShadow = true;
    group.add(fascia);
  }

  // 屋脊压条
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(W + overhang * 2 + 0.06, 0.05, 0.13), MAT.slateDark);
  ridgeCap.position.y = rise + 0.02;
  ridgeCap.castShadow = true;
  group.add(ridgeCap);

  parent.add(group);
  return group;
}
