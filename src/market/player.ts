import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MarketMaterials } from './materials';
import { MarketTextures } from './textures';

function tint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = geo.attributes.normal;
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const ny = n ? n.getY(i) : 0;
    const k = ny > 0.65 ? 1.035 : ny < -0.3 ? 0.82 : 1;
    colors[i * 3] = c.r * k;
    colors[i * 3 + 1] = c.g * k;
    colors[i * 3 + 2] = c.b * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function part(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const m = new THREE.Mesh(tint(geo, color), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * 夜市里唯一会走动的主角。奶油色外套、青绿围巾、手提小灯笼，
 * 体块做成小手办的圆润比例；腿部与臂部有独立 pivot，走路时轻轻摆。
 */
export class Player {
  readonly root = new THREE.Group();
  readonly position = new THREE.Vector3(0, 0.035, 6.1);
  readonly facing = new THREE.Vector3(0, 0, -1);
  private body = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private head = new THREE.Group();
  private scarfTailA = new THREE.Group();
  private scarfTailB = new THREE.Group();
  private lantern = new THREE.Group();
  private lanternLight: THREE.PointLight;
  private walkPhase = 0;
  private speed = 0;
  private yaw = 0;
  private targetYaw = 0;

  constructor(mats: MarketMaterials, tex: MarketTextures) {
    this.root.name = 'player';
    this.root.add(this.body);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.root.scale.setScalar(1.05);

    // 脚边一小团暖光，让主角在大远景里也容易被一眼找到
    const poolMat = mats.playerGlow.clone();
    poolMat.opacity = 0.26;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.1), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.006;
    pool.layers.set(1);
    pool.renderOrder = 9;
    this.root.add(pool);

    const mat = mats.player;
    const cream = 0xe3cdaa;
    const creamLight = 0xf0ddbd;
    const coatShadow = 0xc0a985;
    const teal = 0x3d7772;
    const tealLight = 0x5d938b;
    const rust = 0x8e4d39;
    const hair = 0x382723;
    const hairLight = 0x4a332c;
    const skin = 0xf0c7a3;
    const pants = 0x4d5a5d;
    const boot = 0x573a31;

    // 影子：圆圆的、软软的一团，跟着脚走
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.7), mats.shadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    shadow.renderOrder = 2;
    this.root.add(shadow);

    // 腿
    for (const [group, sx] of [
      [this.legL, -1],
      [this.legR, 1]
    ] as const) {
      group.position.set(sx * 0.095, 0.5, 0);
      this.body.add(group);
      part(
        group,
        new THREE.CapsuleGeometry(0.065, 0.24, 3, 7),
        pants,
        mat,
        0,
        -0.03,
        0
      );
      part(
        group,
        new RoundedBoxGeometry(0.14, 0.13, 0.24, 2, 0.045),
        boot,
        mat,
        0,
        -0.23,
        0.045
      );
      part(
        group,
        new RoundedBoxGeometry(0.145, 0.05, 0.255, 2, 0.02),
        boot,
        mat,
        0,
        -0.282,
        0.045
      );
    }

    // 身体 / 大衣
    this.body.position.y = 0;
    part(
      this.body,
      new THREE.CapsuleGeometry(0.165, 0.25, 3, 10),
      cream,
      mat,
      0,
      0.72,
      0
    );
    const coat = part(
      this.body,
      new THREE.CylinderGeometry(0.21, 0.27, 0.36, 12),
      creamLight,
      mat,
      0,
      0.56,
      0
    );
    coat.rotation.y = Math.PI / 12;
    part(this.body, new THREE.CylinderGeometry(0.275, 0.28, 0.045, 12), 0x9a7c55, mat, 0, 0.385, 0);
    part(
      this.body,
      new RoundedBoxGeometry(0.18, 0.38, 0.04, 2, 0.02),
      coatShadow,
      mat,
      0,
      0.63,
      0.18
    );
    // 背上折下来的小兜帽，给背影一个清楚的青绿色轮廓
    const hood = part(
      this.body,
      new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      teal,
      mat,
      0,
      0.86,
      -0.14
    );
    hood.rotation.x = 1.04;
    hood.scale.set(1.16, 0.9, 0.6);
    part(this.body, new RoundedBoxGeometry(0.11, 0.28, 0.035, 1, 0.012), tealLight, mat, 0, 0.72, -0.2);
    // 腰间的细皮带与铜扣
    part(this.body, new RoundedBoxGeometry(0.35, 0.045, 0.24, 1, 0.012), 0x6c4b33, mat, 0, 0.55, 0);
    part(this.body, new THREE.BoxGeometry(0.055, 0.04, 0.012), 0xc59854, mat, 0, 0.55, 0.132);
    // 大衣扣子与口袋
    for (let i = 0; i < 2; i++) {
      part(this.body, new THREE.SphereGeometry(0.015, 6, 5), 0x9a7448, mat, 0.02, 0.7 - i * 0.13, 0.205);
      part(this.body, new RoundedBoxGeometry(0.09, 0.05, 0.025, 1, 0.01), coatShadow, mat, -0.115, 0.56 - i * 0.11, 0.195);
    }
    // 斜挎包
    part(this.body, new RoundedBoxGeometry(0.2, 0.22, 0.11, 2, 0.04), 0x8c6444, mat, -0.22, 0.64, 0.02);
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.014, 4, 20, Math.PI * 0.85),
      new THREE.MeshBasicMaterial({ color: 0x725135 })
    );
    strap.position.set(-0.07, 0.78, 0.04);
    strap.rotation.set(0, 0, -0.25);
    this.body.add(strap);
    part(this.body, new THREE.SphereGeometry(0.025, 6, 5), 0xc89854, mat, -0.22, 0.72, 0.09);

    // 手臂
    const arm = (group: THREE.Group, sx: number) => {
      group.position.set(sx * 0.215, 0.82, 0);
      group.rotation.z = sx * 0.18;
      this.body.add(group);
      part(group, new THREE.CapsuleGeometry(0.05, 0.2, 3, 7), creamLight, mat, 0, -0.13, 0);
      part(group, new THREE.CylinderGeometry(0.055, 0.06, 0.06, 7), teal, mat, 0, -0.225, 0);
      part(group, new THREE.SphereGeometry(0.055, 7, 5), skin, mat, 0, -0.29, 0.015);
    };
    arm(this.armL, -1);
    arm(this.armR, 1);
    // 右手拿一盏小灯笼
    this.lantern.position.set(0, -0.42, 0.055);
    this.armL.add(this.lantern);
    part(this.lantern, new THREE.CylinderGeometry(0.007, 0.007, 0.2, 5), 0x5d4430, mat, 0, 0.11, 0);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffc777, toneMapped: false });
    const paper = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), glowMat);
    paper.scale.y = 1.22;
    this.lantern.add(paper);
    part(this.lantern, new THREE.CylinderGeometry(0.06, 0.065, 0.022, 8), 0x6e4530, mat, 0, 0.095, 0);
    part(this.lantern, new THREE.CylinderGeometry(0.05, 0.055, 0.02, 8), 0x6e4530, mat, 0, -0.095, 0);
    part(this.lantern, new THREE.TorusGeometry(0.055, 0.008, 4, 10), 0x9b5f37, mat, 0, 0.07, 0).rotation.x = Math.PI / 2;
    part(this.lantern, new THREE.TorusGeometry(0.055, 0.008, 4, 10), 0xa96a3d, mat, 0, -0.07, 0).rotation.x = Math.PI / 2;
    this.lanternLight = new THREE.PointLight(0xffb75f, 1.2, 2.2, 2.0);
    this.lanternLight.position.set(0, 0, 0);
    this.lantern.add(this.lanternLight);
    // 小灯笼的柔光（只在后期光晕层渲染）
    const spriteMat = new THREE.SpriteMaterial({
      map: tex.glow,
      color: 0xffbf75,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false
    });
    const glowSprite = new THREE.Sprite(spriteMat);
    glowSprite.scale.set(0.65, 0.65, 1);
    glowSprite.position.set(0, 0, 0.01);
    glowSprite.layers.set(1);
    glowSprite.renderOrder = 21;
    this.lantern.add(glowSprite);

    // 围巾
    part(this.body, new THREE.TorusGeometry(0.14, 0.045, 6, 14), teal, mat, 0, 0.91, 0).rotation.x = Math.PI / 2;
    part(this.body, new THREE.SphereGeometry(0.055, 6, 5), tealLight, mat, -0.03, 0.89, 0.14);
    this.scarfTailA.position.set(0.04, 0.88, 0.11);
    this.body.add(this.scarfTailA);
    part(this.scarfTailA, new RoundedBoxGeometry(0.07, 0.3, 0.03, 1, 0.012), teal, mat, 0, -0.15, 0);
    this.scarfTailA.rotation.z = 0.18;
    this.scarfTailB.position.set(-0.07, 0.84, 0.03);
    this.body.add(this.scarfTailB);
    part(this.scarfTailB, new RoundedBoxGeometry(0.06, 0.24, 0.028, 1, 0.01), tealLight, mat, 0, -0.12, -0.02);
    this.scarfTailB.rotation.z = -0.26;

    // 头部：脸留得开阔一点，帽子和刘海只压在上半张脸上
    this.head.position.set(0, 1.04, 0);
    this.body.add(this.head);
    part(this.head, new THREE.SphereGeometry(0.205, 16, 12), skin, mat, 0, 0, 0.012);
    // 后脑与发顶
    const hairBack = part(this.head, new THREE.SphereGeometry(0.218, 15, 12), hair, mat, 0, 0.035, -0.09);
    hairBack.scale.set(1.01, 1.015, 0.96);
    const hairCap = part(
      this.head,
      new THREE.SphereGeometry(0.22, 15, 10, 0, Math.PI * 2, Math.PI * 0.02, Math.PI * 0.42),
      hairLight,
      mat,
      0,
      0.035,
      -0.02
    );
    hairCap.rotation.x = -0.03;
    // 两侧的短发，像两小撮别在耳前
    part(this.head, new THREE.SphereGeometry(0.092, 9, 7), hair, mat, -0.185, -0.005, 0.015);
    part(this.head, new THREE.SphereGeometry(0.092, 9, 7), hairLight, mat, 0.185, -0.005, 0.015);
    part(this.head, new THREE.SphereGeometry(0.055, 7, 6), skin, mat, -0.2, 0.0, 0.0);
    part(this.head, new THREE.SphereGeometry(0.055, 7, 6), skin, mat, 0.2, 0.0, 0.0);
    // 刘海：只搭在眉线上方，不遮眼睛
    const bangL = part(this.head, new THREE.SphereGeometry(0.1, 9, 7), hairLight, mat, -0.08, 0.13, 0.16);
    bangL.scale.set(1.2, 0.6, 0.52);
    bangL.rotation.z = -0.16;
    const bangR = part(this.head, new THREE.SphereGeometry(0.1, 9, 7), hair, mat, 0.075, 0.14, 0.165);
    bangR.scale.set(1.15, 0.58, 0.5);
    bangR.rotation.z = 0.12;
    const bangM = part(this.head, new THREE.SphereGeometry(0.075, 8, 6), hairLight, mat, 0.0, 0.165, 0.18);
    bangM.scale.set(1.0, 0.48, 0.42);
    // 一顶松松的芥末色毛线帽，帽檐停在额头上方
    const beanie = part(
      this.head,
      new THREE.SphereGeometry(0.228, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.33),
      0xc88d51,
      mat,
      0,
      0.14,
      -0.02
    );
    beanie.rotation.x = -0.06;
    part(this.head, new THREE.TorusGeometry(0.203, 0.032, 6, 20), 0xd5a05f, mat, 0, 0.205, -0.02).rotation.x = Math.PI / 2;
    part(this.head, new THREE.SphereGeometry(0.055, 9, 7), 0xe0b577, mat, 0, 0.375, -0.03);
    // 帽子上的小布签
    part(this.head, new THREE.BoxGeometry(0.035, 0.035, 0.014), 0x9d5e42, mat, 0.04, 0.3, 0.185);

    // 五官
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2e2020, toneMapped: false });
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xfff5de, toneMapped: false });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), eyeMat);
    eyeL.position.set(-0.068, 0.022, 0.2);
    eyeL.scale.set(0.9, 1.18, 0.55);
    this.head.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), eyeMat);
    eyeR.position.set(0.068, 0.022, 0.2);
    eyeR.scale.set(0.9, 1.18, 0.55);
    this.head.add(eyeR);
    for (const sx of [-1, 1]) {
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 5, 4), shineMat);
      shine.position.set(sx * 0.075, 0.031, 0.216);
      this.head.add(shine);
    }
    // 腮红与一点小小的笑
    const blushL = part(this.head, new THREE.SphereGeometry(0.036, 7, 5), 0xe69a86, mat, -0.105, -0.065, 0.18);
    blushL.scale.set(1, 0.45, 0.16);
    const blushR = part(this.head, new THREE.SphereGeometry(0.036, 7, 5), 0xe69a86, mat, 0.105, -0.065, 0.18);
    blushR.scale.set(1, 0.45, 0.16);
    const mouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.026, 0.0045, 3, 10, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x7a4038, toneMapped: false })
    );
    mouth.position.set(0, -0.075, 0.204);
    mouth.rotation.z = Math.PI;
    this.head.add(mouth);
    part(this.head, new THREE.SphereGeometry(0.012, 6, 4), 0xd9a68c, mat, 0, -0.035, 0.213);

    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    // 小灯笼的光多做一层接触光，不要额外生成太多阴影
    this.lanternLight.castShadow = false;
  }

  get worldPosition(): THREE.Vector3 {
    return this.root.position;
  }

  setTargetYawFromDirection(dx: number, dz: number): void {
    if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
    this.targetYaw = Math.atan2(dx, dz);
  }

  update(dt: number, time: number, moving: boolean, speedRatio = 1): void {
    this.speed += ((moving ? speedRatio : 0) - this.speed) * Math.min(1, dt * 9);
    const move = Math.max(0, Math.min(1, this.speed));
    this.walkPhase += dt * (6.8 + move * 3.2) * Math.max(0.1, move);

    // 转向缓动
    let diff = this.targetYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 8.5);
    this.root.rotation.y = this.yaw;

    const stride = Math.sin(this.walkPhase);
    const stride2 = Math.sin(this.walkPhase + Math.PI);
    const sway = Math.sin(this.walkPhase * 2);
    this.legL.rotation.x = stride * 0.58 * move;
    this.legR.rotation.x = stride2 * 0.58 * move;
    this.armR.rotation.x = stride2 * 0.36 * move;
    this.armL.rotation.x = stride * 0.18 * move;
    this.armL.rotation.z = -0.16 - move * 0.06;
    this.armR.rotation.z = 0.16 + move * 0.05;
    this.body.position.y = Math.abs(sway) * 0.028 * move + Math.sin(time * 1.5) * 0.004;
    this.body.rotation.z = sway * 0.018 * move;
    this.body.rotation.x = 0.03 * move;
    this.head.rotation.z = -sway * 0.012 * move;
    this.head.rotation.x = -0.02 * move + Math.sin(time * 1.2) * 0.008;

    // 围巾和灯笼的二级摆动
    this.scarfTailA.rotation.x = 0.08 + stride2 * 0.2 * move + Math.sin(time * 1.4) * 0.06;
    this.scarfTailB.rotation.x = 0.04 + stride * 0.14 * move + Math.sin(time * 1.2 + 1) * 0.05;
    this.lantern.rotation.z = Math.sin(time * 2.0) * 0.05 + stride * 0.12 * move;
    this.lantern.rotation.x = Math.sin(time * 1.6 + 0.8) * 0.035 + 0.05;
    this.lanternLight.intensity = 1.15 + Math.sin(time * 2.1) * 0.12 + Math.sin(time * 5.7) * 0.04;
  }

  setPosition(x: number, z: number): void {
    this.position.set(x, 0.035, z);
    this.root.position.copy(this.position);
  }
}

