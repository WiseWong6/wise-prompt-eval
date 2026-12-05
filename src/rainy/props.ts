import * as THREE from 'three';
import { RainyMats, GLOW_TEX } from './materials';
import { RainyTextures } from './textures';
import { STORE, ROAD, WALK, HALF, BRAND } from './config';

export interface PropsResult {
  group: THREE.Group;
  transparent: THREE.Group;
  trafficLamps: { mesh: THREE.Mesh; color: number }[];
  pedestrianLamps: { mesh: THREE.Mesh; color: number }[];
  lampGlows: THREE.Mesh[];
  flickerLamps: THREE.Mesh[];
}

function bx(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 10): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);
function tubeBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, seg = 10): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  m.castShadow = true;
  return m;
}

function wireTube(a: THREE.Vector3, b: THREE.Vector3, sag: number, r: number, mat: THREE.Material): THREE.Mesh {
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  const geo = new THREE.TubeGeometry(curve, 18, r, 4, false);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/** 局部小画布：路牌 / 告示 */
function plateTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const JPF = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';

function signPlane(w: number, h: number, tex: THREE.CanvasTexture, emissive = 0.1): THREE.Mesh {
  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: emissive,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

export function buildProps(mats: RainyMats, tex: RainyTextures): PropsResult {
  const group = new THREE.Group();
  const transparent = new THREE.Group();
  const trafficLamps: { mesh: THREE.Mesh; color: number }[] = [];
  const pedestrianLamps: { mesh: THREE.Mesh; color: number }[] = [];
  const lampGlows: THREE.Mesh[] = [];
  const flickerLamps: THREE.Mesh[] = [];

  /* ================= 电线杆 ================= */
  const poleAt = (x: number, z: number, h: number) => {
    const g = new THREE.Group();
    g.add(cyl(0.13, 0.17, h, mats.metalPole, x, h / 2, z, 9));
    g.add(cyl(0.22, 0.26, 0.24, mats.curb, x, 0.12, z, 9));
    // 横担
    for (const yy of [h - 0.5, h - 1.35]) {
      const arm = bx(1.9, 0.09, 0.09, mats.darkMetal, x, yy, z);
      g.add(arm);
      for (const dx of [-0.7, 0, 0.7]) {
        g.add(cyl(0.05, 0.06, 0.14, mats.shelfLight, x + dx, yy + 0.11, z, 7));
      }
    }
    // 变压器
    const tr = cyl(0.24, 0.24, 0.72, mats.metalPole, x + 0.28, h - 2.3, z, 10);
    g.add(tr);
    g.add(cyl(0.26, 0.26, 0.08, mats.darkMetal, x + 0.28, h - 1.92, z, 10));
    // 爬梯脚钉
    for (let i = 0; i < 8; i++) {
      g.add(bx(0.24, 0.03, 0.03, mats.darkMetal, x - 0.15, 1.4 + i * 0.55, z));
    }
    return g;
  };

  const poleA = { x: -3.95, z: 3.55, h: 7.9 };
  const poleB = { x: -3.95, z: -9.2, h: 7.2 };
  const poleC = { x: 3.2, z: 9.75, h: 7.0 };
  group.add(poleAt(poleA.x, poleA.z, poleA.h));
  group.add(poleAt(poleB.x, poleB.z, poleB.h));
  group.add(poleAt(poleC.x, poleC.z, poleC.h));

  // 电线
  const wireY = poleA.h - 0.45;
  for (const [yOff, sag] of [
    [-0.62, 1.0],
    [-0.45, 1.15],
    [-0.28, 1.3],
  ]) {
    group.add(
      wireTube(new THREE.Vector3(poleA.x, wireY + yOff, poleA.z), new THREE.Vector3(poleB.x, poleB.h - 0.85 + yOff * 0.8, poleB.z), sag, 0.022, mats.wire)
    );
    group.add(
      wireTube(
        new THREE.Vector3(poleA.x, wireY + yOff, poleA.z),
        new THREE.Vector3(poleC.x - 0.6, poleC.h - 0.95 + yOff * 0.9, poleC.z),
        sag * 1.5,
        0.022,
        mats.wire
      )
    );
  }
  // 入户线
  group.add(
    wireTube(new THREE.Vector3(poleA.x + 0.2, 5.4, poleA.z), new THREE.Vector3(STORE.x0 + 0.1, 3.5, -0.2), 0.45, 0.018, mats.wire)
  );
  group.add(
    wireTube(new THREE.Vector3(poleA.x + 0.2, 5.1, poleA.z), new THREE.Vector3(STORE.x0 + 0.1, 3.2, -0.1), 0.4, 0.016, mats.wire)
  );

  /* ================= 路灯 ================= */
  const streetLamp = (x: number, z: number, h: number, dirZ: number, mat: THREE.MeshBasicMaterial) => {
    const g = new THREE.Group();
    g.add(cyl(0.075, 0.1, h, mats.metalPole, x, h / 2, z, 8));
    // 弯臂
    const armCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x, h, z),
      new THREE.Vector3(x, h + 0.5, z + dirZ * 0.85),
      new THREE.Vector3(x, h + 0.42, z + dirZ * 1.55)
    );
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.055, 6, false), mats.metalPole);
    g.add(arm);
    // 灯罩
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.34, 0.24, 12, 1, true), mats.metalPole);
    shade.position.set(x, h + 0.3, z + dirZ * 1.72);
    g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffeccb }));
    bulb.position.set(x, h + 0.19, z + dirZ * 1.72);
    g.add(bulb);
    // 光晕
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), mat);
    glow.position.set(x, h + 0.12, z + dirZ * 1.72);
    glow.layers.set(1);
    transparent.add(glow);
    lampGlows.push(glow);
    // 地面灯杆投下的软影
    return g;
  };
  const lampGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffcf9a,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    map: GLOW_TEX,
  });
  group.add(streetLamp(-0.25, 3.62, 4.6, 1, lampGlowMat));
  group.add(streetLamp(2.6, 9.42, 4.8, -1, lampGlowMat));

  /* ================= 信号灯 ================= */
  const tlX = -9.55;
  const tlZ = 9.15;
  group.add(cyl(0.09, 0.11, 5.2, mats.metalPole, tlX, 2.6, tlZ, 8));
  const tlArm = bx(2.4, 0.08, 0.08, mats.metalPole, tlX + 1.15, 4.9, tlZ);
  group.add(tlArm);
  const head = bx(1.05, 0.38, 0.22, mats.darkMetal, tlX + 2.1, 4.72, tlZ);
  head.rotation.y = -0.42;
  group.add(head);
  const lampColors = [0x5ce8a8, 0xffcc66, 0xff6b6b];
  lampColors.forEach((c, i) => {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 12),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.2 })
    );
    disc.position.set(tlX + 1.78 + i * 0.31, 4.72, tlZ + 0.13 - i * 0.02);
    disc.rotation.y = -0.42;
    disc.position.x += Math.sin(-0.42) * 0.0;
    group.add(disc);
    trafficLamps.push({ mesh: disc, color: c });
    // 灯罩
    const hood = bx(0.24, 0.05, 0.14, mats.darkMetal, disc.position.x, 4.86, disc.position.z);
    hood.rotation.y = -0.42;
    group.add(hood);
  });

  // 行人信号灯
  const pedPole = cyl(0.07, 0.09, 3.4, mats.metalPole, -9.42, 1.7, 8.1, 8);
  group.add(pedPole);
  const pedBox = bx(0.34, 0.68, 0.2, mats.darkMetal, -9.42, 3.0, 8.1);
  group.add(pedBox);
  const pedTop = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), new THREE.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.15 }));
  pedTop.position.set(-9.42, 3.14, 8.22);
  group.add(pedTop);
  const pedBot = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), new THREE.MeshBasicMaterial({ color: 0x5ce8a8, transparent: true, opacity: 0.15 }));
  pedBot.position.set(-9.42, 2.86, 8.22);
  group.add(pedBot);
  pedestrianLamps.push({ mesh: pedTop, color: 0xff6b6b }, { mesh: pedBot, color: 0x5ce8a8 });

  /* ================= 停在路边的轻型厢车 ================= */
  const keiVan = (x: number, z: number, rot: number) => {
    const g = new THREE.Group();
    const cream = new THREE.MeshLambertMaterial({ color: 0xd9dedb });
    const dark = new THREE.MeshLambertMaterial({ color: 0x33404a });
    g.add(bx(1.52, 0.72, 3.3, cream, 0, 0.82, 0));
    g.add(bx(1.56, 0.36, 3.34, dark, 0, 0.44, 0));
    g.add(bx(1.44, 0.72, 2.5, cream, 0, 1.45, -0.2));
    // 车窗
    g.add(bx(1.46, 0.42, 2.3, dark, 0, 1.48, -0.15));
    g.add(bx(1.3, 0.42, 0.06, dark, 0, 1.48, 1.06));
    // 车顶
    g.add(bx(1.5, 0.08, 3.2, cream, 0, 1.83, -0.05));
    g.add(bx(1.2, 0.06, 1.4, mats.metalPole, 0, 1.9, -0.3));
    // 保险杠
    g.add(bx(1.58, 0.16, 0.14, mats.darkMetal, 0, 0.5, 1.68));
    g.add(bx(1.58, 0.16, 0.14, mats.darkMetal, 0, 0.5, -1.68));
    // 轮子
    for (const wx of [-0.75, 0.75]) {
      for (const wz of [-1.12, 1.12]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10), mats.darkMetal);
        wheel.position.set(wx, 0.3, wz);
        wheel.rotation.z = Math.PI / 2;
        g.add(wheel);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 8), mats.metalPole);
        hub.position.set(wx, 0.3, wz);
        hub.rotation.z = Math.PI / 2;
        g.add(hub);
      }
    }
    // 尾灯与车牌
    g.add(bx(0.3, 0.14, 0.05, new THREE.MeshBasicMaterial({ color: 0xff5f5f }), -0.55, 0.95, -1.69));
    g.add(bx(0.3, 0.14, 0.05, new THREE.MeshBasicMaterial({ color: 0xff5f5f }), 0.55, 0.95, -1.69));
    g.add(bx(0.44, 0.16, 0.03, mats.whitePaint, 0, 0.62, -1.7));
    // 后视镜
    g.add(bx(0.22, 0.12, 0.06, dark, -0.82, 1.5, 0.85));
    g.add(bx(0.22, 0.12, 0.06, dark, 0.82, 1.5, 0.85));
    g.position.set(x, 0.02, z);
    g.rotation.y = rot;
    return g;
  };
  group.add(keiVan(-8.05, 5.3, 0.06));

  /* ================= 护栏 ================= */
  const railRun = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.round(len / 1.15));
    const ang = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      group.add(cyl(0.045, 0.05, 0.85, mats.shelfLight, x0 + (x1 - x0) * t, 0.47, z0 + (z1 - z0) * t, 7));
    }
    for (const yy of [0.86, 0.55]) {
      const bar = bx(0.06, 0.05, len, mats.shelfLight, (x0 + x1) / 2, yy, (z0 + z1) / 2);
      bar.rotation.y = ang;
      group.add(bar);
    }
  };
  railRun(-3.25, 3.8, -0.45, 3.8);

  /* ================= 自动贩卖机 ================= */
  const vendingMachine = (x: number, z: number, rotY: number, accent: number) => {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: accent });
    const body = bx(1.02, 1.86, 0.72, bodyMat, 0, 0.95, 0);
    g.add(body);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.82), mats.vending);
    front.position.set(0, 0.95, 0.365);
    g.add(front);
    // 顶部与底部包边
    g.add(bx(1.06, 0.06, 0.76, mats.metalPole, 0, 1.9, 0));
    g.add(bx(1.06, 0.1, 0.76, mats.darkMetal, 0, 0.05, 0));
    // 侧板
    g.add(bx(1.04, 1.8, 0.02, mats.metalPole, 0, 0.95, -0.37));
    // 取货口
    g.add(bx(0.62, 0.16, 0.06, mats.darkMetal, -0.12, 0.3, 0.38));
    g.add(bx(0.3, 0.06, 0.04, mats.shelfLight, 0.32, 0.42, 0.38));
    g.position.set(x, 0.02, z);
    g.rotation.y = rotY;
    return g;
  };
  group.add(vendingMachine(7.72, 1.66, -0.5, 0xf3f6f4));
  group.add(vendingMachine(8.86, 1.72, -0.62, 0xf6efe6));
  // 贩卖机旁回收箱
  group.add(bx(0.4, 0.62, 0.4, mats.bandTeal, 9.62, 0.32, 1.5));
  group.add(bx(0.42, 0.05, 0.42, mats.metalPole, 9.62, 0.65, 1.5));

  /* ================= 自行车 ================= */
  const buildBicycle = (x: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    const R = 0.32;
    const wheelGeo = new THREE.TorusGeometry(R, 0.028, 5, 18);
    for (const wx of [-0.5, 0.5]) {
      const wheel = new THREE.Mesh(wheelGeo, mats.darkMetal);
      wheel.position.set(wx, R, 0);
      wheel.rotation.y = Math.PI / 2;
      g.add(wheel);
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, R * 2, 3), mats.metalPole);
        sp.position.set(wx, R, 0);
        sp.rotation.x = (i / 3) * Math.PI;
        g.add(sp);
      }
    }
    const pts: [THREE.Vector3, THREE.Vector3][] = [
      [new THREE.Vector3(-0.5, R, 0), new THREE.Vector3(-0.02, R, 0)],
      [new THREE.Vector3(-0.02, R, 0), new THREE.Vector3(-0.1, 0.68, 0)],
      [new THREE.Vector3(-0.1, 0.68, 0), new THREE.Vector3(0.38, 0.64, 0)],
      [new THREE.Vector3(0.38, 0.64, 0), new THREE.Vector3(0.5, R, 0)],
      [new THREE.Vector3(0.1, 0.46, 0), new THREE.Vector3(0.38, 0.64, 0)],
    ];
    pts.forEach(([a, b]) => g.add(tubeBetween(a, b, 0.028, mats.metalPole, 5)));
    g.add(tubeBetween(new THREE.Vector3(0.38, 0.64, 0), new THREE.Vector3(0.4, 0.86, 0), 0.022, mats.metalPole, 5));
    g.add(tubeBetween(new THREE.Vector3(0.4, 0.86, -0.17), new THREE.Vector3(0.4, 0.86, 0.17), 0.02, mats.darkMetal, 5));
    const seat = bx(0.24, 0.06, 0.11, mats.darkMetal, -0.12, 0.75, 0);
    g.add(seat);
    g.add(bx(0.26, 0.18, 0.2, mats.metalPole, 0.42, 0.76, 0));
    g.position.set(x, WALK.level, z);
    g.rotation.y = rotY;
    return g;
  };
  group.add(buildBicycle(-2.6, 2.05, 0.38));

  /* ================= 雨伞架 ================= */
  const umbrellaStand = (x: number, z: number) => {
    const g = new THREE.Group();
    g.add(bx(0.46, 0.42, 0.3, mats.metalPole, 0, 0.21, 0));
    g.add(bx(0.42, 0.02, 0.26, mats.darkMetal, 0, 0.02, 0));
    const colors = [0x8fe4d2, 0xff8371, 0x3d5670, 0xf7c9d8, 0x2f7f7a];
    for (let i = 0; i < 5; i++) {
      const umb = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.72, 6), new THREE.MeshLambertMaterial({ color: colors[i] }));
      umb.position.set(-0.16 + (i % 3) * 0.16, 0.4, -0.06 + ((i / 3) | 0) * 0.12);
      umb.rotation.z = 0.12 - (i % 3) * 0.1;
      g.add(umb);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 4, 8), mats.darkMetal);
      handle.position.set(umb.position.x + 0.02, 0.76, umb.position.z);
      g.add(handle);
    }
    g.position.set(x, WALK.level, z);
    return g;
  };
  group.add(umbrellaStand(1.72, 1.28));
  group.add(umbrellaStand(4.55, 1.05));

  /* ================= 垃圾桶 ================= */
  const binAt = (x: number, z: number, color: number) => {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color });
    g.add(bx(0.34, 0.72, 0.32, bodyMat, 0, 0.36, 0));
    g.add(bx(0.36, 0.05, 0.34, mats.darkMetal, 0, 0.73, 0));
    g.add(bx(0.2, 0.12, 0.03, mats.darkMetal, 0, 0.58, 0.17));
    g.position.set(x, WALK.level, z);
    return g;
  };
  group.add(binAt(0.1, 0.95, 0x276a67));
  group.add(binAt(0.48, 0.95, 0x5f7fa8));
  group.add(binAt(0.86, 0.95, 0xb35f56));

  /* ================= 公告栏（西墙转角） ================= */
  const board = new THREE.Group();
  board.add(bx(1.5, 1.1, 0.07, mats.darkMetal, 0, 0, 0));
  const bPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.98), mats.bulletin);
  bPlane.position.set(0, 0, 0.045);
  board.add(bPlane);
  board.position.set(STORE.x0 - 0.14, 1.62, -0.95);
  board.rotation.y = -Math.PI / 2;
  group.add(board);

  /* ================= 空调外机（小巷墙） ================= */
  const acUnit = (x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.add(bx(0.82, 0.6, 0.34, mats.shelfLight, 0, 0, 0));
    g.add(bx(0.86, 0.05, 0.38, mats.metalPole, 0, 0.31, 0));
    const grille = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), mats.darkMetal);
    grille.position.set(0, 0, 0.18);
    g.add(grille);
    for (let i = 0; i < 4; i++) {
      g.add(bx(0.5, 0.02, 0.02, mats.darkMetal, 0, -0.2 + i * 0.06, 0.19));
    }
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    return g;
  };
  group.add(acUnit(STORE.x1 + 0.3, 0.9, -2.2, Math.PI / 2));
  group.add(acUnit(STORE.x1 + 0.3, 0.9, -1.25, Math.PI / 2));
  group.add(acUnit(STORE.x1 + 0.28, 1.7, -1.72, Math.PI / 2));
  group.add(acUnit(-0.55, 0.55, STORE.z0 - 0.32, 0));
  // 冷媒管
  const pipePts: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(STORE.x1 + 0.16, 0.9, -2.4), new THREE.Vector3(STORE.x1 + 0.16, 2.9, -2.4)],
    [new THREE.Vector3(STORE.x1 + 0.16, 2.9, -2.4), new THREE.Vector3(STORE.x1 + 0.16, 3.4, -2.4)],
    [new THREE.Vector3(STORE.x1 + 0.16, 0.9, -1.05), new THREE.Vector3(STORE.x1 + 0.16, 3.4, -1.05)],
  ];
  pipePts.forEach(([a, b]) => group.add(tubeBetween(a, b, 0.035, mats.shelfLight, 6)));

  /* ================= 后门与门灯 ================= */
  group.add(bx(0.9, 2.0, 0.08, mats.metalFrame, STORE.x1 + 0.24, 1.05, -5.6));
  group.add(bx(0.22, 0.28, 0.16, mats.darkMetal, STORE.x1 + 0.34, 2.35, -5.6));
  const doorBulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a8 }));
  doorBulb.position.set(STORE.x1 + 0.36, 2.22, -5.6);
  group.add(doorBulb);
  flickerLamps.push(doorBulb);

  /* ================= 小巷杂物 ================= */
  const dumpster = bx(1.15, 0.95, 0.75, mats.bandTeal, 9.15, 0.48, -3.4);
  group.add(dumpster);
  group.add(bx(1.2, 0.08, 0.8, mats.darkMetal, 9.15, 0.98, -3.4));
  const crates = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    crates.add(bx(0.44, 0.3, 0.34, new THREE.MeshLambertMaterial({ color: i % 2 ? 0x9ec3f0 : 0xe8b04a }), 8.6 + (i % 2) * 0.48, 0.17 + ((i / 2) | 0) * 0.32, -1.8));
  }
  group.add(crates);
  group.add(bx(0.5, 0.5, 0.5, mats.shelfLight, 9.6, 0.26, -0.9));
  // 小巷壁灯
  const alleyLampArm = bx(0.06, 0.06, 0.36, mats.darkMetal, STORE.x1 + 0.18, 2.7, -4.2);
  group.add(alleyLampArm);
  const alleyBulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a8 }));
  alleyBulb.position.set(STORE.x1 + 0.18, 2.62, -4.02);
  group.add(alleyBulb);
  flickerLamps.push(alleyBulb);
  // 小巷里的旧自行车
  group.add(buildBicycle(9.25, -2.6, -0.9));

  /* ================= 路牌与停止标志 ================= */
  const stopTex = plateTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#e05d5d';
    ctx.fillRect(-72, -72, 144, 144);
    ctx.restore();
    ctx.fillStyle = '#e05d5d';
    ctx.beginPath();
    ctx.moveTo(w / 2, 22);
    ctx.lineTo(w - 24, h - 52);
    ctx.lineTo(24, h - 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8ec';
    ctx.font = `700 42px ${JPF}`;
    ctx.textAlign = 'center';
    ctx.fillText('止まれ', w / 2, h - 70);
  });
  const stopSign = signPlane(0.62, 0.62, stopTex, 0.15);
  stopSign.position.set(-3.82, 2.55, 3.42);
  stopSign.rotation.y = 0.5;
  group.add(stopSign);
  group.add(tubeBetween(new THREE.Vector3(-3.9, 2.0, 3.5), new THREE.Vector3(-3.9, 2.55, 3.5), 0.03, mats.metalPole, 6));

  const streetNameTex = plateTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2f7f7a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#eafff8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#f4fffb';
    ctx.font = `700 52px ${JPF}`;
    ctx.textAlign = 'center';
    ctx.fillText('ほしぞら通り', w / 2, 78);
    ctx.font = `500 18px ${JPF}`;
    ctx.fillText('HOSHIZORA  DORI', w / 2, 106);
  });
  const streetSign = signPlane(0.9, 0.225, streetNameTex, 0.2);
  streetSign.position.set(-3.82, 3.05, 3.45);
  streetSign.rotation.y = 0.5;
  group.add(streetSign);

  const parkTex = plateTex(256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#f7f3e6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2f7f7a';
    ctx.fillRect(0, 0, w, 66);
    ctx.fillStyle = '#f7f3e6';
    ctx.font = `700 34px ${JPF}`;
    ctx.textAlign = 'center';
    ctx.fillText('P', w / 2, 46);
    ctx.fillStyle = '#1f4f56';
    ctx.font = `700 30px ${JPF}`;
    ctx.fillText('駐車場', w / 2, 130);
    ctx.font = `500 22px ${JPF}`;
    ctx.fillText('3台', w / 2, 168);
    ctx.fillStyle = '#ff8371';
    ctx.fillRect(30, 210, w - 60, 8);
    ctx.fillStyle = '#5f8b86';
    ctx.font = `500 18px ${JPF}`;
    ctx.fillText('24時間  営業', w / 2, 262);
  });
  const parkSign = signPlane(0.52, 0.78, parkTex, 0.12);
  parkSign.position.set(9.55, 2.0, 2.3);
  parkSign.rotation.y = 0.1;
  group.add(parkSign);
  group.add(tubeBetween(new THREE.Vector3(9.55, 0.6, 2.32), new THREE.Vector3(9.55, 2.0, 2.32), 0.025, mats.metalPole, 6));

  /* ================= 转角护柱与锥桶 ================= */
  for (let i = 0; i < 3; i++) {
    const x = -4.1 + i * 0.9;
    group.add(cyl(0.07, 0.075, 0.78, mats.shelfLight, x, WALK.level + 0.39, 3.75, 8));
    group.add(cyl(0.078, 0.078, 0.08, mats.whitePaint, x, WALK.level + 0.66, 3.75, 8));
  }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 10), new THREE.MeshLambertMaterial({ color: 0xff8371 }));
  cone.position.set(7.6, 0.23, -0.6);
  group.add(cone);
  group.add(bx(0.34, 0.03, 0.34, mats.darkMetal, 7.6, 0.03, -0.6));

  /* ================= 远景绿化 ================= */
  const hedgeRun = (x0: number, z0: number, x1: number, z1: number, depth: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(x1 - x0, z1 - z0);
    const height = 0.5;
    const segX = Math.max(8, Math.round(len / 0.38));
    const geo = new THREE.BoxGeometry(len, height, depth, segX, 1, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const t = Math.max(0, py / height + 0.5);
      const f = t * t;
      const bump =
        Math.sin(px * 3.1 + 1.3) * 0.055 + Math.sin(px * 7.7 + 0.4) * 0.028 + Math.sin(px * 1.7) * 0.04;
      pos.setY(i, py + f * bump);
      pos.setX(i, px + f * Math.sin(pz * 5.0 + px * 0.7) * 0.035);
      pos.setZ(i, pz + f * Math.sin(px * 2.3) * 0.05);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats.hedgeDeep);
    mesh.position.set((x0 + x1) / 2, WALK.level + height / 2, (z0 + z1) / 2);
    mesh.rotation.y = ang - Math.PI / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  hedgeRun(-HALF + 0.55, HALF - 0.32, HALF - 0.55, HALF - 0.32, 0.95);
  hedgeRun(-HALF + 0.32, -HALF + 0.55, -HALF + 0.32, 8.6, 0.95);

  const tree = (x: number, z: number, h: number, scale: number) => {
    const g = new THREE.Group();
    g.add(cyl(0.09 * scale, 0.16 * scale, h, mats.trunk, x, WALK.level + h / 2, z, 7));
    for (let i = 0; i < 4; i++) {
      const r = (0.75 + Math.sin(i * 3.1) * 0.18) * scale;
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), i % 2 ? mats.hedge : mats.hedgeDeep);
      blob.position.set(x + Math.cos(i * 2.1) * 0.45 * scale, WALK.level + h + Math.sin(i * 1.7) * 0.3 * scale, z + Math.sin(i * 2.4) * 0.4 * scale);
      blob.scale.y = 0.82;
      blob.castShadow = true;
      g.add(blob);
    }
    return g;
  };
  group.add(tree(-9.72, 7.1, 2.2, 0.86));
  group.add(tree(8.1, 9.72, 2.4, 0.96));
  group.add(tree(-9.78, -5.2, 2.1, 0.8));

  /* ================= 后场围栏 ================= */
  const fenceRun = (x0: number, z: number, x1: number) => {
    const len = x1 - x0;
    const n = Math.round(len / 0.42);
    for (let i = 0; i <= n; i++) {
      group.add(cyl(0.025, 0.025, 1.25, mats.metalPole, x0 + (len * i) / n, 0.62, z, 5));
    }
    group.add(bx(len, 0.05, 0.05, mats.metalPole, (x0 + x1) / 2, 1.2, z));
    group.add(bx(len, 0.05, 0.05, mats.metalPole, (x0 + x1) / 2, 0.5, z));
  };
  fenceRun(-1.0, -11.5, 7.4);

  return { group, transparent, trafficLamps, pedestrianLamps, lampGlows, flickerLamps };
}
