// 小龙（彩蛋）：睡在前侧剖面左下方、水面之下的洞穴里。洞穴边缘暗、里面透着暖橙光，向上飘着 z，每隔几秒冒一小团鼾烟。
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { TANK, clamp, lerp, REDUCED } from './core.js';
import { U } from './uniforms.js';
import { makeZTexture } from './textures.js';
import { CAVE } from './tank.js';

const std = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardNodeMaterial({ color, roughness, metalness: 0, ...extra });
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export class Dragon {
  constructor(world, ctx) {
    this.world = world;
    this.ctx = ctx;                 // terrain / water / fx / audio / ui / erupt
    this.state = 'sleep';
    this.t = 0;
    this.age = 0;
    this.found = false;
    this.snoreT = 1.5;
    this.splashed = false;
    this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._v3 = new THREE.Vector3();
    this._build(world);
    this.light = new THREE.PointLight(new THREE.Color(1.0, 0.5, 0.16), 1.3, 2.4, 2);
    this.light.position.set(CAVE.x, CAVE.y + 0.08, TANK - 0.5);
    world.add(this.light);
    this.flameLight = new THREE.PointLight(new THREE.Color(1.0, 0.55, 0.2), 0, 3, 2);
    world.add(this.flameLight);
    this._buildZs(world);
    this.place();
  }

  _build(world) {
    const bodyMat = std(0x3fa896, 0.5);
    const bellyMat = std(0xf2dfae, 0.6);
    const hornMat = std(0xf08a66, 0.5);
    const wingMat = std(0xf2a07a, 0.6, { side: THREE.DoubleSide, transparent: true, opacity: 0.93 });
    const darkMat = std(0x241a18, 0.5);
    const eyeMat = std(0xfaf6ea, 0.3);
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
      this.root.add(m);
      return m;
    };
    this.root = new THREE.Group();
    // 蜷起的身体 + 浅色肚皮
    this.body = add(new THREE.SphereGeometry(0.15, 20, 14), bodyMat, 0, 0.11, -0.02, 1.12, 0.82, 0.95);
    add(new THREE.SphereGeometry(0.125, 16, 12), bellyMat, 0, 0.08, 0.07, 0.95, 0.7, 0.62);
    // 尾巴绕到身前
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 0.06, -0.14), new THREE.Vector3(0.18, 0.05, -0.02), new THREE.Vector3(0.16, 0.045, 0.12),
      new THREE.Vector3(0.06, 0.04, 0.2), new THREE.Vector3(-0.07, 0.04, 0.17),
    ]);
    add(new THREE.TubeGeometry(curve, 22, 0.03, 6, false), bodyMat, 0, 0, 0);
    add(new THREE.ConeGeometry(0.03, 0.07, 6), hornMat, -0.1, 0.05, 0.19, 1, 1, 1).rotation.x = Math.PI / 2;
    // 背刺
    for (let i = 0; i < 4; i++) {
      const s = add(new THREE.ConeGeometry(0.018, 0.055, 5), hornMat, -0.02 + i * 0.01, 0.235 - i * 0.004, -0.12 + i * 0.055);
      s.rotation.x = -0.35;
    }
    // 头
    this.head = new THREE.Group();
    this.head.position.set(0, 0.205, 0.075);
    this.root.add(this.head);
    const hAdd = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
      this.head.add(m);
      return m;
    };
    hAdd(new THREE.SphereGeometry(0.095, 18, 14), bodyMat, 0, 0, 0, 1.0, 0.88, 1.0);
    hAdd(new THREE.SphereGeometry(0.055, 12, 10), bodyMat, 0, -0.025, 0.082, 1.1, 0.66, 1.2);
    hAdd(new THREE.SphereGeometry(0.045, 12, 10), bellyMat, 0, -0.055, 0.07, 1.05, 0.5, 1.1);
    hAdd(new THREE.SphereGeometry(0.008, 6, 5), darkMat, -0.018, -0.004, 0.142);
    hAdd(new THREE.SphereGeometry(0.008, 6, 5), darkMat, 0.018, -0.004, 0.142);
    this.eyes = [];
    this.lids = [];
    for (const sx of [-1, 1]) {
      const e = hAdd(new THREE.SphereGeometry(0.021, 10, 8), eyeMat, sx * 0.052, 0.018, 0.058);
      hAdd(new THREE.SphereGeometry(0.011, 8, 6), darkMat, sx * 0.054, 0.018, 0.075);
      const lid = hAdd(new THREE.SphereGeometry(0.022, 10, 8), darkMat, sx * 0.052, 0.018, 0.06, 1.15, 0.2, 0.6);
      lid.rotation.z = sx * 0.18;
      this.eyes.push(e); this.lids.push(lid);
      const horn = hAdd(new THREE.ConeGeometry(0.017, 0.075, 6), hornMat, sx * 0.045, 0.09, -0.035);
      horn.rotation.set(-0.55, 0, -sx * 0.25);
      const frill = hAdd(new THREE.ConeGeometry(0.03, 0.06, 4), hornMat, sx * 0.09, 0.02, -0.04, 0.35, 1, 1);
      frill.rotation.set(0.2, 0, -sx * 1.35);
    }
    // 翅膀：蝙蝠翼的轮廓
    const mkWing = (sign) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0); s.lineTo(sign * 0.3, 0.13); s.lineTo(sign * 0.43, 0.03); s.lineTo(sign * 0.33, -0.02);
      s.lineTo(sign * 0.36, -0.1); s.lineTo(sign * 0.22, -0.08); s.lineTo(sign * 0.2, -0.16); s.lineTo(sign * 0.05, -0.1); s.lineTo(0, 0);
      const g = new THREE.ShapeGeometry(s);
      g.rotateX(-Math.PI / 2);
      const grp = new THREE.Group();
      const m = new THREE.Mesh(g, wingMat);
      m.castShadow = true;
      grp.add(m);
      grp.position.set(sign * 0.06, 0.215, -0.02);
      this.root.add(grp);
      return grp;
    };
    this.wingL = mkWing(1);
    this.wingR = mkWing(-1);
    this.root.scale.setScalar(1.7);
    world.add(this.root);
  }

  _buildZs(world) {
    this.zTex = makeZTexture();
    this.zs = [];
    for (let i = 0; i < 3; i++) {
      const op = uniform(0);
      const rot = uniform(0);
      const mat = new THREE.SpriteNodeMaterial({ map: this.zTex, transparent: true, depthWrite: false, depthTest: false });
      mat.opacityNode = op;
      mat.rotationNode = rot;
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 40;
      world.add(sp);
      this.zs.push({ sp, op, rot, phase: i / 3 });
    }
  }

  snout(out) {
    out.set(0, -0.03, 0.15);
    this.head.localToWorld(out);
    return out;
  }

  place() {
    this.root.position.set(CAVE.x + 0.02, CAVE.y - 0.32, TANK - 0.26);
    this.root.rotation.set(0, 0, 0);
  }

  // 点击：唤醒
  click() {
    if (this.state !== 'sleep') return false;
    this.state = 'out'; this.t = 0; this.splashed = false;
    this.ctx.audio.dragonChirp();
    if (!this.found) {
      this.found = true;
      this.ctx.ui.toast('你找到了小龙', 'gold', 4.5);
    }
    return true;
  }

  _flightPose(pos, vel, dt) {
    const g = this.root;
    g.position.copy(pos);
    const hs = Math.hypot(vel.x, vel.z);
    const yaw = Math.atan2(vel.x, vel.z);
    const pitch = -Math.atan2(vel.y, hs + 1e-4) * 0.55;
    let dy = yaw - this.lastYaw || 0;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.lastYaw = yaw;
    const roll = clamp(-dy / Math.max(dt, 1e-3) * 0.12, -0.7, 0.7);
    g.rotation.y += Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y)) * Math.min(1, dt * 8);
    g.rotation.x = lerp(g.rotation.x, pitch, Math.min(1, dt * 6));
    g.rotation.z = lerp(g.rotation.z, roll, Math.min(1, dt * 5));
  }

  update(dt, time) {
    const fx = this.ctx.fx, audio = this.ctx.audio, T = this.ctx.terrain;
    const V = T.V;
    const root = this.root;
    let spread = 0;      // 0 收翅 1 展开
    let flap = 0;
    let awake = false;

    if (this.state === 'sleep') {
      this.age += dt;
      this.place();
      root.rotation.set(0, 0, 0);
      // 呼吸
      const br = 1 + 0.055 * Math.sin(time * 1.7);
      this.body.scale.set(1.12, 0.82 * br, 0.95);
      this.head.position.y = 0.205 + 0.004 * Math.sin(time * 1.7);
      // 鼾烟
      this.snoreT -= dt;
      if (this.snoreT <= 0) {
        this.snoreT = 3.1 + Math.random() * 0.6;
        const s = this.snout(this._v);
        fx.snore(s.x, s.y, s.z + 0.04, 0, 1);
        audio.snore();
      }
    } else {
      awake = true;
      this.t += dt;
      const t = this.t;
      const home = this._v3.set(CAVE.x + 0.02, CAVE.y - 0.32, TANK - 0.26);
      const pos = this._v, vel = this._v2;
      if (this.state === 'out') {
        spread = smooth(t / 0.5); flap = 1;
        if (!this.path) {
          const a0 = Math.atan2(home.z - V.z, home.x - V.x);
          this.a0 = a0;
          this.circleStart = new THREE.Vector3(V.x + Math.cos(a0) * 1.8, 3.25, V.z + Math.sin(a0) * 1.8);
          this.path = new THREE.CatmullRomCurve3([
            home.clone(), new THREE.Vector3(home.x, -0.9, home.z - 0.08), new THREE.Vector3(home.x - 0.15, 0.5, home.z - 0.5),
            new THREE.Vector3(home.x - 0.45, 2.3, home.z - 1.5), this.circleStart,
          ], false, 'centripetal');
        }
        const u = smooth(t / 1.5);
        this.path.getPoint(u, pos); this.path.getPoint(Math.min(1, u + 0.01), vel); vel.sub(pos);
        if (!this.splashed && pos.y > 0) { this._surface(pos); }
        if (t >= 1.5) { this.state = 'circle'; this.t = 0; }
      } else if (this.state === 'circle') {
        spread = 1; flap = 1;
        const a = this.a0 - (t / 2.0) * Math.PI * 2.15;
        pos.set(V.x + Math.cos(a) * 1.8, 3.25 + Math.sin(t * 2.2) * 0.12, V.z + Math.sin(a) * 1.8);
        const a2 = a - 0.02;
        vel.set(Math.cos(a2) * 1.8, 0, Math.sin(a2) * 1.8).sub(new THREE.Vector3(pos.x - V.x, 0, pos.z - V.z));
        if (t >= 2.0) {
          this.state = 'descend'; this.t = 0;
          this.from = pos.clone();
          const la = T.gullyAng + Math.PI;
          const lx = V.x + Math.cos(la) * 0.72, lz = V.z + Math.sin(la) * 0.72;
          this.land = new THREE.Vector3(lx, T.h(lx, lz) + 0.02, lz);
        }
      } else if (this.state === 'descend') {
        spread = 1; flap = 0.5;
        const u = smooth(t / 0.8);
        pos.lerpVectors(this.from, this.land, u);
        pos.y = lerp(this.from.y, this.land.y, u) + Math.sin(u * Math.PI) * 0.25;
        vel.subVectors(this.land, this.from);
        if (t >= 0.8) { this.state = 'land'; this.t = 0; this.flamed = false; }
      } else if (this.state === 'land') {
        pos.copy(this.land);
        // 面向火山口
        const yaw = Math.atan2(V.x - pos.x, V.z - pos.z);
        root.rotation.y += Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y)) * Math.min(1, dt * 7);
        root.rotation.x = lerp(root.rotation.x, -0.25, Math.min(1, dt * 6));
        root.rotation.z = lerp(root.rotation.z, 0, Math.min(1, dt * 6));
        spread = 0.5 * (1 - smooth(t / 0.5));
        if (t > 0.45 && t < 1.05) {
          // 朝火山口喷一小团火
          if (!this.flamed) { this.flamed = true; audio.dragonFire(); }
          const s = this.snout(new THREE.Vector3());
          const d = new THREE.Vector3(V.x - s.x, (T.h(V.x, V.z) + 0.1 - s.y) * 0.6, V.z - s.z).normalize();
          fx.dragonFlame(s.x, s.y, s.z, d.x, d.y, d.z);
          this.flameLight.position.copy(s).addScaledVector(d, 0.25);
          this.flameLight.intensity = 5 + Math.random() * 3;
          U.eruption.value = Math.max(U.eruption.value, 0.35);
        } else this.flameLight.intensity *= 0.8;
        if (t >= 1.8) {
          this.state = 'back'; this.t = 0; this.splashed = false;
          const up = new THREE.Vector3(this.land.x, 3.3, this.land.z);
          const mid = new THREE.Vector3(V.x + 0.4, 3.5, V.z + 1.6);
          this.path = new THREE.CatmullRomCurve3([
            this.land.clone(), up, mid,
            new THREE.Vector3(home.x - 0.4, 2.0, home.z - 1.2), new THREE.Vector3(home.x - 0.12, 0.3, home.z - 0.45),
            new THREE.Vector3(home.x, -1.0, home.z - 0.08), home.clone(),
          ], false, 'centripetal');
        }
      } else if (this.state === 'back') {
        spread = smooth(1 - Math.max(0, (t - 1.9) / 0.4)); flap = t < 1.9 ? 1 : 0.2;
        const u = smooth(t / 2.3);
        this.path.getPoint(u, pos); this.path.getPoint(Math.min(1, u + 0.01), vel); vel.sub(pos);
        if (!this.splashed && t > 0.9 && pos.y < 0) { this._surface(pos); }
        if (t >= 2.3) { this.state = 'settle'; this.t = 0; }
      } else if (this.state === 'settle') {
        this.place();
        root.rotation.set(0, 0, 0);
        spread = 0.4 * (1 - smooth(t / 0.6));
        if (t >= 0.7) { this.state = 'sleep'; this.path = null; audio.dragonPuff(); }
      }
      if (this.state === 'out' || this.state === 'circle' || this.state === 'descend' || this.state === 'back') this._flightPose(pos, vel, dt);
      this.body.scale.set(1.12, 0.82, 0.95);
    }

    // 眼睛与翅膀
    for (let i = 0; i < 2; i++) {
      this.eyes[i].visible = awake;
      this.lids[i].visible = !awake;
    }
    const foldY = lerp(1.15, 0.0, spread), foldZ = lerp(0.55, 0.0, spread);
    const f = Math.sin(time * 15) * 0.75 * flap;
    this.wingL.rotation.set(0, foldY, foldZ + f);
    this.wingR.rotation.set(0, -foldY, -foldZ - f);
    this.flameLight.intensity *= Math.exp(-dt * 12);

    // z 字母往上飘
    const s = this.snout(this._v2);
    for (const z of this.zs) {
      const show = this.state === 'sleep';
      z.sp.visible = show;
      if (!show) continue;
      const p = (time / 2.7 + z.phase) % 1;
      z.sp.position.set(s.x + Math.sin(p * 5) * 0.05, s.y + p * 0.5, s.z + 0.05 + p * 0.62);
      const sc = 0.1 + 0.1 * p;
      z.sp.scale.set(sc, sc, 1);
      z.op.value = Math.pow(Math.sin(p * Math.PI), 0.8);
      z.rot.value = Math.sin(p * 6) * 0.45;
    }
    // 洞穴暖光微微跳动
    this.light.intensity = (1.25 + Math.sin(time * 1.9) * 0.12 + Math.sin(time * 4.7) * 0.05) * (U.glow.value * 0.85 + 0.15);
  }

  _surface(pos) {
    // 破水而出 / 入水
    this.splashed = true;
    this.ctx.water.splash(pos.x, pos.z, 0.05, 0.34);
    this.ctx.fx.splash(pos.x, pos.z, 0, 1.4);
    this.ctx.audio.plop(1.2);
  }
}
