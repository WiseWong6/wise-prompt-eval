import * as THREE from 'three';
import { RainyMats } from './materials';
import { HALF, PLINTH_H, ROAD, WALK, STORE } from './config';
import { RainyTextures } from './textures';

export interface LayerBundle {
  group: THREE.Group;
  transparent: THREE.Group;
}

function slabFromXZ(pts: [number, number][], thickness: number, mat: THREE.Material, yTop: number): THREE.Mesh {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, yTop - thickness, 0);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function flatFromXZ(pts: [number, number][], mat: THREE.Material, y: number): THREE.Mesh {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotY = 0
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** 圆角街角的人行道轮廓 */
function sidewalkOutline(): [number, number][] {
  const pts: [number, number][] = [];
  pts.push([HALF, STORE.z1]);
  pts.push([HALF, ROAD.southZ0]);
  pts.push([-2.95, ROAD.southZ0]);
  const cx = -2.95;
  const cz = ROAD.southZ0 - WALK.cornerR;
  for (let i = 1; i <= 10; i++) {
    const a = Math.PI / 2 + (i / 10) * (Math.PI / 2);
    pts.push([cx + Math.cos(a) * WALK.cornerR, cz + Math.sin(a) * WALK.cornerR]);
  }
  pts.push([WALK.westX0, -HALF]);
  pts.push([STORE.x0, -HALF]);
  pts.push([STORE.x0, STORE.z1]);
  return pts;
}

export function buildBase(mats: RainyMats, tex: RainyTextures): LayerBundle {
  const group = new THREE.Group();
  const transparent = new THREE.Group();

  /* ---------- 底座 ---------- */
  const plinthTopMat = mats.asphalt.clone();
  (plinthTopMat as THREE.MeshLambertMaterial).map = tex.asphalt;
  const plinthMats = [mats.plinth, mats.plinth, plinthTopMat, mats.plinth, mats.plinth, mats.plinth];
  const body = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, PLINTH_H, HALF * 2), plinthMats);
  body.position.y = -PLINTH_H / 2;
  body.receiveShadow = true;
  group.add(body);

  // 底座下唇（陈列台般的倒角边）
  const lip = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 0.34, 0.22, HALF * 2 + 0.34), mats.darkMetal);
  lip.position.y = -PLINTH_H + 0.11;
  lip.receiveShadow = true;
  group.add(lip);

  // 铭牌
  const plate = box(4.6, 1.15, 0.06, mats.nameplate, 0, -0.72, HALF + 0.03);
  plate.castShadow = false;
  group.add(plate);
  const plateFrame = box(4.9, 1.4, 0.04, mats.darkMetal, 0, -0.72, HALF + 0.005);
  plateFrame.castShadow = false;
  group.add(plateFrame);

  /* ---------- 路面 ---------- */
  const roadSouth = flatFromXZ(
    [
      [-HALF, ROAD.southZ0],
      [HALF, ROAD.southZ0],
      [HALF, ROAD.southZ1],
      [-HALF, ROAD.southZ1],
    ],
    mats.asphalt,
    0.008
  );
  roadSouth.receiveShadow = true;
  group.add(roadSouth);

  const roadWest = flatFromXZ(
    [
      [ROAD.westX0, -HALF],
      [ROAD.westX1, -HALF],
      [ROAD.westX1, ROAD.southZ0],
      [ROAD.westX0, ROAD.southZ0],
    ],
    mats.asphalt,
    0.008
  );
  group.add(roadWest);

  /* ---------- 人行道 ---------- */
  const walk = slabFromXZ(sidewalkOutline(), WALK.level, mats.sidewalk, WALK.level);
  group.add(walk);

  // 对面人行道
  group.add(
    slabFromXZ(
      [
        [-HALF, ROAD.southZ1],
        [HALF, ROAD.southZ1],
        [HALF, HALF],
        [-HALF, HALF],
      ],
      WALK.level,
      mats.sidewalk,
      WALK.level
    )
  );
  group.add(
    slabFromXZ(
      [
        [-HALF, -HALF],
        [ROAD.westX0, -HALF],
        [ROAD.westX0, ROAD.southZ1],
        [-HALF, ROAD.southZ1],
      ],
      WALK.level,
      mats.sidewalk,
      WALK.level
    )
  );

  /* ---------- 路缘石 ---------- */
  const curbSegs: { a: [number, number]; b: [number, number] }[] = [];
  const outline = sidewalkOutline();
  for (let i = 0; i < outline.length - 1; i++) {
    const [ax, az] = outline[i];
    const [bx, bz] = outline[i + 1];
    // 只给临街的两段加路缘石
    if (i <= 11) curbSegs.push({ a: [ax, az], b: [bx, bz] });
  }
  curbSegs.forEach(({ a, b }) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.02) return;
    const ang = Math.atan2(dx, dz);
    const nx = Math.cos(ang);
    const nz = -Math.sin(ang);
    const cx = (a[0] + b[0]) / 2 - nx * 0.07;
    const cz = (a[1] + b[1]) / 2 - nz * 0.07;
    const seg = box(0.17, 0.19, len + 0.02, mats.curb, cx, 0.045, cz, ang);
    seg.castShadow = false;
    group.add(seg);
  });

  // 对面路缘
  group.add(box(HALF * 2, 0.19, 0.17, mats.curb, 0, 0.045, ROAD.southZ1 - 0.07));
  group.add(box(0.17, 0.19, HALF * 2, mats.curb, ROAD.westX0 + 0.07, 0.045, 0));

  /* ---------- 排水沟 ---------- */
  const gutter1 = box(HALF + 4.6 - 0.2, 0.035, 0.42, mats.grate, (-4.6 + HALF) / 2, 0.02, ROAD.southZ0 + 0.24);
  gutter1.castShadow = false;
  group.add(gutter1);
  const gutter2 = box(0.42, 0.035, HALF + 4.0, mats.grate, ROAD.westX0 - 0.24, 0.02, (-HALF + ROAD.southZ0) / 2);
  gutter2.castShadow = false;
  group.add(gutter2);

  // 沟里的水面（反射用）
  group.add(box(HALF + 4.2, 0.01, 0.3, mats.puddle, (-4.6 + HALF) / 2, 0.022, ROAD.southZ0 + 0.24));

  /* ---------- 路面标线 ---------- */
  const roadMidZ = (ROAD.southZ0 + ROAD.southZ1) / 2;
  const roadMidX = (ROAD.westX0 + ROAD.westX1) / 2;
  // 中央虚线
  for (let x = -HALF + 0.8; x < HALF - 0.8; x += 3.2) {
    if (x > -5.6 && x < -2.2) continue;
    const dash = box(1.5, 0.02, 0.15, mats.whitePaint, x, 0.016, roadMidZ);
    dash.castShadow = false;
    group.add(dash);
  }
  for (let z = -HALF + 0.8; z < ROAD.southZ0 - 0.6; z += 3.2) {
    const dash = box(0.15, 0.02, 1.5, mats.whitePaint, roadMidX, 0.016, z);
    dash.castShadow = false;
    group.add(dash);
  }
  // 停止线
  group.add(box(3.4, 0.022, 0.34, mats.whitePaint, -2.2, 0.017, ROAD.southZ0 + 0.55));
  // 斑马线 A（横跨南侧道路）
  for (let i = 0; i < 6; i++) {
    const z = ROAD.southZ0 + 0.55 + i * 0.8;
    const bar = box(3.5, 0.024, 0.44, mats.whitePaint, -2.2, 0.018, z);
    bar.castShadow = false;
    group.add(bar);
  }
  // 斑马线 B（横跨西侧道路）
  for (let i = 0; i < 6; i++) {
    const x = ROAD.westX0 + 0.55 + i * 0.8;
    const bar = box(0.44, 0.024, 3.3, mats.whitePaint, x, 0.018, 1.75);
    bar.castShadow = false;
    group.add(bar);
  }
  // 路口转角导流线
  group.add(box(0.18, 0.022, 2.6, mats.whitePaint, ROAD.westX1 + 0.5, 0.017, 5.4, 0));
  // 停车位（巷口东侧）
  for (let i = 0; i < 3; i++) {
    group.add(box(0.14, 0.022, 4.4, mats.whitePaint, 8.7 + i * 1.55, 0.026, -4.4));
  }
  group.add(box(4.78, 0.022, 0.14, mats.whitePaint, 9.5, 0.026, -6.6));
  group.add(box(1.2, 0.16, 0.24, mats.curb, 9.3, 0.09, -6.3));
  group.add(box(1.2, 0.16, 0.24, mats.curb, 10.8, 0.09, -6.3));

  // 盲道
  const tactile = box(1.4, 0.02, 1.4, mats.yellowPaint, -2.2, WALK.level + 0.012, 3.4);
  tactile.castShadow = false;
  group.add(tactile);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 6), mats.yellowPaint);
      dot.position.set(-2.2 - 0.56 + i * 0.28, WALK.level + 0.028, 3.4 - 0.56 + j * 0.28);
      group.add(dot);
    }
  }

  /* ---------- 后场与小巷地面 ---------- */
  const backLot = flatFromXZ(
    [
      [STORE.x0, -HALF],
      [HALF, -HALF],
      [HALF, ROAD.southZ0 - 3.4],
      [STORE.x0, ROAD.southZ0 - 3.4],
    ],
    mats.curb,
    0.014
  );
  group.add(backLot);

  /* ---------- 积水 ---------- */
  const puddleShape = (cx: number, cz: number, rx: number, rz: number, seed: number): [number, number][] => {
    let s = seed;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    const pts: [number, number][] = [];
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wob = 0.72 + 0.28 * Math.sin(a * 2.4 + seed) + (rnd() - 0.5) * 0.16;
      pts.push([cx + Math.cos(a) * rx * wob, cz + Math.sin(a) * rz * wob]);
    }
    return pts;
  };

  const puddles: [number, number, number, number, number][] = [
    [-6.6, 6.1, 1.85, 1.2, 3],
    [-5.0, 2.2, 1.3, 0.95, 8],
    [0.6, 3.2, 1.5, 0.7, 12],
    [4.9, 2.9, 1.15, 0.55, 21],
    [-2.1, 7.9, 1.2, 0.75, 27],
    [-8.3, -2.4, 0.85, 1.6, 33],
    [9.3, -2.0, 1.0, 1.4, 41],
  ];
  puddles.forEach(([x, z, rx, rz, seed]) => {
    const p = flatFromXZ(puddleShape(x, z, rx, rz, seed), mats.puddle, 0.026);
    p.receiveShadow = false;
    group.add(p);
  });

  /* ---------- 井盖 ---------- */
  const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 20), mats.darkMetal);
  manhole.position.set(-6.3, 0.02, 7.7);
  manhole.receiveShadow = true;
  group.add(manhole);
  const manholeRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 6, 24), mats.metalPole);
  manholeRing.rotation.x = Math.PI / 2;
  manholeRing.position.set(-6.3, 0.04, 7.7);
  group.add(manholeRing);

  return { group, transparent };
}
