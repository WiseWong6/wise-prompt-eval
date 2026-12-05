// 生命：村庄（4 间木屋 + 6 名村民）、棕榈、种植的灌木与蕨类、螃蟹、海鸥。小龙单独在 dragon.js。
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vec3, float, sin, uniform } from 'three/tsl';
import { TANK, makeRng, clamp, lerp } from './core.js';
import { U } from './uniforms.js';
import { makePlankTexture, makeThatchTexture, makeFrondTexture, makeTrunkTexture } from './textures.js';

const MAX_PALMS = 56;
const FRONDS = 9;
const MAX_SHRUBS = 70;
const MAX_FERNS = 90;

const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardNodeMaterial({ color, roughness, metalness: 0, ...extra });
const easeOutBack = (t) => { const c = 1.5; t = clamp(t, 0, 1) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };

// 弯曲的分节树干：底在原点，顶端偏到 +x
function makeTrunkGeometry() {
  const g = new THREE.CylinderGeometry(0.016, 0.034, 1, 6, 10, true);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + 0.22 * y * y); }
  g.computeVertexNormals();
  return g;
}
// 下垂的叶片：沿 +x 伸展，边缘向下折
function makeFrondGeometry() {
  const g = new THREE.PlaneGeometry(1, 0.3, 12, 2);
  g.translate(0.5, 0, 0);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, -0.42 * x * x - Math.abs(z) * 0.5 + 0.05 * Math.sin(x * 9));
  }
  g.computeVertexNormals();
  return g;
}

export class Life {
  constructor(world, ctx) {
    this.world = world;
    this.ctx = ctx;             // terrain / lava / water / fx / audio / erupt / props
    this.rng = Math.random;
    this.huts = []; this.villagers = []; this.crabs = []; this.gulls = [];
    this.palms = []; this.shrubs = []; this.ferns = [];
    this.cheerT = 0; this.pokeAcc = 0;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
    this._e = new THREE.Euler();
    this.time = 0;
    this._buildMaterials();
    this._buildInstances();
  }
  setRandom(rnd) { this.rng = rnd; }
  r(a, b) { return a + (b - a) * this.rng(); }

  _buildMaterials() {
    this.mats = {
      roof: new THREE.MeshStandardNodeMaterial({ map: makeThatchTexture(), roughness: 0.92, metalness: 0 }),
      door: std(0x4a2f1a, 0.9),
      win: new THREE.MeshStandardNodeMaterial({ color: 0x3a2a1c, roughness: 0.6 }),
      ruin: std(0x1b1613, 1.0),
      skin: std(0xf0c9a0, 0.75),
      trunk: new THREE.MeshStandardNodeMaterial({ map: makeTrunkTexture(), roughness: 0.9, metalness: 0 }),
      frond: new THREE.MeshStandardNodeMaterial({ map: makeFrondTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.72, metalness: 0 }),
      coconut: std(0x6a4420, 0.8),
      shrub: std(0x5c9a34, 0.88),
      crab: std(0xe0501f, 0.55),
      gull: std(0xf3f1ea, 0.8),
      beak: std(0xf0a030, 0.6),
    };
    this.mats.win.emissiveNode = vec3(1.0, 0.72, 0.36).mul(U.night).mul(1.8);
    this.plankTex = makePlankTexture();
  }

  _buildInstances() {
    const w = this.world;
    // 棕榈：树干、叶片、椰子
    this.trunks = new THREE.InstancedMesh(makeTrunkGeometry(), this.mats.trunk, MAX_PALMS);
    this.fronds = new THREE.InstancedMesh(makeFrondGeometry(), this.mats.frond, MAX_PALMS * FRONDS + MAX_FERNS * 5);
    const nutGeo = new THREE.SphereGeometry(0.036, 8, 6);
    this.nuts = new THREE.InstancedMesh(nutGeo, this.mats.coconut, MAX_PALMS * 3);
    // 灌木
    const shrubGeo = new THREE.IcosahedronGeometry(1, 1);
    const sp = shrubGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const k = 1 + 0.18 * Math.sin(sp.getX(i) * 9.1 + sp.getY(i) * 7.3) * Math.cos(sp.getZ(i) * 8.7);
      sp.setXYZ(i, sp.getX(i) * k, Math.max(-0.25, sp.getY(i)) * 0.75 * k, sp.getZ(i) * k);
    }
    shrubGeo.computeVertexNormals();
    this.shrubMesh = new THREE.InstancedMesh(shrubGeo, this.mats.shrub, MAX_SHRUBS);
    // 螃蟹：身体 + 眼柄 + 钳 + 腿
    const parts = [];
    const body = new THREE.SphereGeometry(1, 12, 8); body.scale(0.03, 0.018, 0.022); body.translate(0, 0.02, 0); parts.push(body);
    for (const sx of [-1, 1]) {
      const eye = new THREE.SphereGeometry(0.006, 6, 5); eye.translate(sx * 0.012, 0.045, 0.018); parts.push(eye);
      const claw = new THREE.SphereGeometry(0.012, 7, 6); claw.scale(1.3, 0.7, 1); claw.translate(sx * 0.02, 0.014, 0.04); parts.push(claw);
      for (let l = 0; l < 3; l++) {
        const leg = new THREE.BoxGeometry(0.03, 0.004, 0.004);
        leg.translate(sx * 0.04, 0.016 - l * 0.004, -0.012 + l * 0.012);
        parts.push(leg);
      }
    }
    this.crabMesh = new THREE.InstancedMesh(mergeGeometries(parts), this.mats.crab, 6);
    for (const m of [this.trunks, this.fronds, this.nuts, this.shrubMesh, this.crabMesh]) {
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
      w.add(m);
    }
    this.fronds.castShadow = true;
    // 墙 / 门的几何
    this.wallGeo = new THREE.BoxGeometry(0.34, 0.2, 0.28);
    this.roofGeo = new THREE.ConeGeometry(0.295, 0.17, 4);
    this.doorGeo = new THREE.PlaneGeometry(0.085, 0.12);
    this.winGeo = new THREE.PlaneGeometry(0.06, 0.055);
    this.villagerGeo = { body: new THREE.CapsuleGeometry(0.032, 0.062, 3, 8), head: new THREE.SphereGeometry(0.034, 10, 8) };
    this.gullGeo = { body: new THREE.CapsuleGeometry(0.022, 0.07, 3, 8), wing: new THREE.BoxGeometry(0.17, 0.005, 0.055), beak: new THREE.ConeGeometry(0.008, 0.03, 6) };
    this.gullGeo.body.rotateX(Math.PI / 2);
    this.gullGeo.wing.translate(0.085, 0, 0);
    this.gullGeo.beak.rotateX(Math.PI / 2);
    this.shirtCols = [0xe8543a, 0x2f8fd6, 0xf2b23a, 0x4cae55, 0xd9659a, 0x8a5ad6];
  }

  // ── 换岛：清掉旧的，重新布置 ──────────────────────────────────────────
  reset(seed) {
    const r0 = this.rng;
    this.rng = makeRng(seed * 31 + 7).next;
    this._layout(seed);
    this.rng = r0;
  }

  _layout(seed) {
    const T = this.ctx.terrain, rng = this.rng;
    const w = this.world;
    for (const h of this.huts) w.remove(h.group, h.ruin);
    for (const v of this.villagers) w.remove(v.group);
    for (const g of this.gulls) w.remove(g.group);
    this.huts.length = 0; this.villagers.length = 0; this.gulls.length = 0; this.crabs.length = 0;
    this.palms.length = 0; this.shrubs.length = 0; this.ferns.length = 0;
    this.cheerT = 0;
    this.trunks.count = 0; this.fronds.count = 0; this.nuts.count = 0; this.shrubMesh.count = 0; this.crabMesh.count = 0;

    // 村庄：沟壑另一侧的草地
    const V = T.V;
    const base = T.gullyAng + Math.PI;
    let best = null;
    for (let k = 0; k < 40; k++) {
      const a = base + this.r(-0.6, 0.6), d = this.r(2.05, 2.55);
      const x = V.x + Math.cos(a) * d, z = V.z + Math.sin(a) * d;
      const h = T.h(x, z), r = Math.hypot(x, z);
      if (h < 0.15 || r > 2.6 || T.flat(x, z) < 0.86 || T.inGully(x, z)) continue;
      const score = T.flat(x, z) - Math.abs(h - 0.2) * 2 - Math.abs(d - 2.35);
      if (!best || score > best.score) best = { x, z, score };
    }
    if (!best) best = { x: V.x + Math.cos(base) * 2.3, z: V.z + Math.sin(base) * 2.3 };
    this.village = best;

    // 4 间木屋
    const a0 = this.r(0, Math.PI);
    const offs = [[-0.38, -0.25], [0.33, -0.33], [0.4, 0.27], [-0.28, 0.36]];
    for (const [ox, oz] of offs) {
      const x0 = best.x + ox * Math.cos(a0) - oz * Math.sin(a0);
      const z0 = best.z + ox * Math.sin(a0) + oz * Math.cos(a0);
      const p = this._findSpot(x0, z0, 0.12, 0.78, 0.35);
      this._addHut(p.x, p.z, this.r(0, Math.PI * 2), this.r(0.95, 1.2));
    }

    // 6 名村民
    for (let i = 0; i < 6; i++) {
      const a = this.r(0, 6.283), d = this.r(0.1, 0.55);
      const p = this._findSpot(best.x + Math.cos(a) * d, best.z + Math.sin(a) * d, 0.12, 0.75, 0.3);
      this._addVillager(p.x, p.z, i);
    }

    // 约 15 棵棕榈
    let tries = 0;
    while (this.palms.length < 15 && tries++ < 900) {
      const a = this.r(0, 6.283), r = this.r(2.15, 2.9);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = T.h(x, z);
      if (h < 0.06 || h > 0.21 || T.flat(x, z) < 0.84 || T.inGullyWide(x, z)) continue;   // 不种在熔岩要经过的沟壑边上
      if (Math.hypot(x - best.x, z - best.z) < 1.0) continue;
      if (this.palms.some((p) => Math.hypot(p.x - x, p.z - z) < 0.32)) continue;
      if (this.huts.some((hu) => Math.hypot(hu.x - x, hu.z - z) < 0.3)) continue;
      this._addPalm(x, z, 1);
    }
    // 几丛灌木点缀草地
    tries = 0;
    let shrubs = 0;
    while (shrubs < 14 && tries++ < 500) {
      const a = this.r(0, 6.283), r = this.r(2.0, 2.75);
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = T.h(x, z);
      if (h < 0.14 || T.flat(x, z) < 0.84 || T.inGully(x, z)) continue;
      if (Math.hypot(x - best.x, z - best.z) < 0.75) continue;
      this._addShrub(x, z, 1);
      shrubs++;
    }
    // 螃蟹：沙滩环带
    tries = 0;
    while (this.crabs.length < 5 && tries++ < 600) {
      const a = this.r(0, 6.283), r = this.r(2.4, 3.2);
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = T.h(x, z);
      if (h < 0.03 || h > 0.09) continue;
      this.crabs.push({ x, z, tx: x, tz: z, t: this.r(0, 2), speed: 0.22, heading: this.r(0, 6.283), face: this.r(0, 6.283) });
    }
    this.crabMesh.count = this.crabs.length;

    // 3 只海鸥
    for (let i = 0; i < 3; i++) this._addGull(i);
    this._refreshPalms();
    this._refreshShrubs();
    for (const c of this.crabs) this._placeCrab(c);
    this.crabMesh.instanceMatrix.needsUpdate = true;
  }

  _findSpot(x0, z0, minH, minFlat, maxR) {
    const T = this.ctx.terrain;
    let best = null;
    for (let k = 0; k < 40; k++) {
      const a = k * 2.39996, d = k * maxR / 40;
      const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
      const h = T.h(x, z), f = T.flat(x, z);
      if (h < minH || f < minFlat || T.inGully(x, z)) continue;
      const score = f - d * 0.4;
      if (!best || score > best.score) best = { x, z, score };
    }
    return best || { x: x0, z: z0 };
  }

  // ── 木屋 ─────────────────────────────────────────────────────────────
  _addHut(x, z, rot, scale) {
    const wallMat = new THREE.MeshStandardNodeMaterial({ map: this.plankTex, roughness: 0.85, metalness: 0 });
    const g = new THREE.Group();
    const walls = new THREE.Mesh(this.wallGeo, wallMat); walls.position.y = 0.1;
    const roof = new THREE.Mesh(this.roofGeo, this.mats.roof); roof.position.y = 0.283; roof.rotation.y = Math.PI / 4;
    const door = new THREE.Mesh(this.doorGeo, this.mats.door); door.position.set(-0.04, 0.06, 0.1405);
    const win = new THREE.Mesh(this.winGeo, this.mats.win); win.position.set(0.085, 0.115, 0.1405);
    for (const m of [walls, roof, door, win]) { m.castShadow = true; m.receiveShadow = true; }
    g.add(walls, roof, door, win);
    const y = this.ctx.terrain.h(x, z) - 0.015;
    g.position.set(x, y, z); g.rotation.y = rot; g.scale.setScalar(scale);
    // 废墟：焦黑的残桩和倒塌的梁
    const ruin = new THREE.Group();
    const stubs = [[-0.14, -0.11, 0.07], [0.14, -0.11, 0.05], [-0.14, 0.11, 0.09], [0.12, 0.12, 0.04]];
    for (const [sx, sz, sh] of stubs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, sh, 0.05), this.mats.ruin);
      m.position.set(sx, sh / 2, sz); m.castShadow = true;
      ruin.add(m);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.03), this.mats.ruin);
    beam.position.set(0.02, 0.02, 0.02); beam.rotation.y = 0.6; beam.castShadow = true;
    ruin.add(beam);
    ruin.position.copy(g.position); ruin.rotation.y = rot; ruin.scale.setScalar(scale);
    ruin.visible = false;
    this.world.add(g, ruin);
    const glowU = uniform(0);
    wallMat.emissiveNode = vec3(1.0, 0.36, 0.06).mul(glowU);
    this.huts.push({ x, z, group: g, ruin, wallMat, glowU, state: 'ok', burnT: 0, burned: 0, rebuilt: false, buildT: 0, scale, y, fireAcc: 0 });
  }

  get hutsStanding() { return this.huts.filter((h) => h.state !== 'ruin').length; }

  igniteHut(h) {
    if (h.state !== 'ok') return;
    h.state = 'burning'; h.burnT = 3.0; h.burned = 0;
    this.ctx.audio.whoosh();
    this.ctx.ui.toast('木屋着火了！', 'warn');
  }
  igniteNear(x, z, r) {
    for (const h of this.huts) if (h.state === 'ok' && Math.hypot(h.x - x, h.z - z) < r + 0.14) this.igniteHut(h);
    for (const p of this.palms) if (p.state === 'ok' && Math.hypot(p.x - x, p.z - z) < r + 0.1) this.ignitePalm(p);
  }
  ignitePalm(p) {
    if (p.state !== 'ok') return;
    p.state = 'burning'; p.burnT = 2.6; p.fireAcc = 0;
    this.ctx.audio.whoosh(0.6);
  }

  // 雨落在燃烧的木屋上：起火不久还能扑灭
  rainOn(x, z) {
    for (const h of this.huts) {
      if (h.state !== 'burning' || Math.hypot(h.x - x, h.z - z) > 0.24 * h.scale) continue;
      h.burnT -= 0.05;
      if (h.burned < 1.25 && this.rng() < 0.25) {
        h.state = 'ok'; h.glowU.value = 0;
        this.ctx.ui.toast('木屋获救了！', 'good');
        this.ctx.audio.saved();
        for (let k = 0; k < 4; k++) this.ctx.fx.smokeWisp(h.x, h.y + 0.25, h.z, 0.8, 0.6);
      }
    }
    for (const p of this.palms) {
      if (p.state === 'burning' && Math.hypot(p.x - x, p.z - z) < 0.2) { p.state = 'ok'; this.ctx.fx.smokeWisp(p.x, p.y + 0.9 * p.scale, p.z, 0.8, 0.6); }
    }
  }

  // 点击废墟：地面冷却后可重建一次
  tryRebuild(x, z) {
    for (const h of this.huts) {
      if (h.state !== 'ruin' || Math.hypot(h.x - x, h.z - z) > 0.22 * h.scale) continue;
      if (h.rebuilt) { this.ctx.ui.toast('这间木屋已经重建过了'); return true; }
      if (this.ctx.lava.tempAt(x, z, 0.4) > 0.3) { this.ctx.ui.toast('地面还烫，等它冷却'); return true; }
      h.state = 'building'; h.buildT = 0; h.rebuilt = true;
      h.ruin.visible = false; h.group.visible = true; h.group.scale.setScalar(0.01);
      this.ctx.audio.knock();
      return true;
    }
    return false;
  }

  // ── 村民 ─────────────────────────────────────────────────────────────
  _addVillager(x, z, i) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.villagerGeo.body, std(this.shirtCols[i % this.shirtCols.length], 0.8));
    const head = new THREE.Mesh(this.villagerGeo.head, this.mats.skin);
    body.position.y = 0.078; head.position.y = 0.165;
    body.castShadow = head.castShadow = true;
    g.add(body, head);
    g.position.set(x, this.ctx.terrain.h(x, z), z);
    this.world.add(g);
    this.villagers.push({ x, z, tx: x, tz: z, group: g, head, state: 'idle', t: this.r(0.5, 2.5), phase: this.r(0, 6), heading: this.r(0, 6.283), hop: 0, fx: 0, fz: 0 });
  }

  poke(x, z) {
    let hit = false;
    for (const v of this.villagers) {
      if (Math.hypot(v.x - x, v.z - z) > 0.16) continue;
      v.hop = 0.3; v.state = v.state === 'cheer' ? v.state : 'idle'; v.t = 1.2;
      hit = true;
    }
    if (hit) this.ctx.audio.chirp();
    return hit;
  }
  cheer(t = 2.2) { this.cheerT = Math.max(this.cheerT, t); }
  scare(x, z, r = 0.5) {
    for (const c of this.crabs) if (Math.hypot(c.x - x, c.z - z) < r) { c.t = 0; c.speed = 0.7; }
  }

  _validVillagerPos(x, z) {
    const T = this.ctx.terrain;
    if (T.h(x, z) < 0.08 || T.flat(x, z) < 0.72) return false;
    for (const h of this.huts) if (Math.hypot(h.x - x, h.z - z) < 0.21 * h.scale) return false;
    return true;
  }

  // ── 棕榈 / 灌木 / 蕨类 ────────────────────────────────────────────────
  _addPalm(x, z, grow) {
    if (this.palms.length >= MAX_PALMS) return null;
    const p = {
      x, z, y: this.ctx.terrain.h(x, z) - 0.02, rot: this.r(0, 6.283), scale: this.r(0.78, 1.25), lean: this.r(0.14, 0.3),
      state: 'ok', burnT: 0, fireAcc: 0, grow, sway: this.r(0, 6.283), fr: [],
    };
    const n = FRONDS;
    for (let f = 0; f < n; f++) {
      p.fr.push({ yaw: (f / n) * 6.283 + this.r(-0.2, 0.2), pitch: this.r(0.28, 0.72), len: this.r(0.5, 0.72) });
    }
    this.palms.push(p);
    return p;
  }
  _addShrub(x, z, grow) {
    if (this.shrubs.length >= MAX_SHRUBS) return null;
    const s = { x, z, y: this.ctx.terrain.h(x, z) - 0.01, rot: this.r(0, 6.283), scale: this.r(0.08, 0.15), grow, tone: this.r(0, 1) };
    this.shrubs.push(s);
    return s;
  }
  _addFern(x, z, grow) {
    if (this.ferns.length >= MAX_FERNS) return null;
    const f = { x, z, y: this.ctx.terrain.h(x, z) - 0.005, rot: this.r(0, 6.283), scale: this.r(0.2, 0.32), grow, fr: [] };
    for (let k = 0; k < 5; k++) f.fr.push({ yaw: (k / 5) * 6.283 + this.r(-0.3, 0.3), pitch: this.r(0.75, 1.15), len: 1 });
    this.ferns.push(f);
    return f;
  }

  // 种植：沙地长棕榈或灌木，岩石长蕨类；新生玄武岩上长蕨类
  plantAt(x, z) {
    const T = this.ctx.terrain, k = T.index(x, z);
    const h = T.h(x, z);
    if (h < 0.035) return 'water';
    if (T.basalt[k]) {
      if (!this._addFern(x, z, 0)) return 'full';
      this.ctx.audio.pluck(1.3);
      return 'fern';
    }
    const flat = T.flat(x, z);
    if (h < 0.2 && flat > 0.86) {
      if (this.rng() < 0.6) { if (!this._addPalm(x, z, 0)) return 'full'; this.ctx.audio.pluck(0.8); return 'palm'; }
      if (!this._addShrub(x, z, 0)) return 'full';
      this.ctx.audio.pluck(1.0);
      return 'shrub';
    }
    if (h >= 0.2 && flat > 0.9) {
      if (!this._addShrub(x, z, 0)) return 'full';
      this.ctx.audio.pluck(1.0);
      return 'shrub';
    }
    if (!this._addFern(x, z, 0)) return 'full';
    this.ctx.audio.pluck(1.3);
    return 'fern';
  }

  _palmTop(p, out) {
    const s = p.scale * p.grow;
    const c = Math.cos(p.rot), sn = Math.sin(p.rot);
    out.set(p.x + c * p.lean * s, p.y + s, p.z - sn * p.lean * s);
    return out;
  }

  _frondMatrix(out, top, yaw, pitch, len, wide, time, sway) {
    const bend = Math.sin(time * 1.4 + sway) * 0.035 * (1 + U.wind.value * 4);
    this._e.set(0, yaw + bend, 0, 'YXZ');
    this._q.setFromEuler(this._e);
    const q2 = _q2.setFromAxisAngle(_Z, -(pitch + bend * 0.8));
    this._q.multiply(q2);
    this._s.set(len, 1, wide);
    out.compose(top, this._q, this._s);
    return out;
  }

  _refreshPalms(time = 0) {
    let fi = 0, ni = 0;
    const top = _v1, m = _m1;
    for (let i = 0; i < this.palms.length; i++) {
      const p = this.palms[i];
      const g = p.grow < 1 ? easeOutBack(p.grow) : 1;
      const sc = p.scale * Math.max(0.001, g);
      // 树干
      this._e.set(0, p.rot, 0);
      this._q.setFromEuler(this._e);
      this._p.set(p.x, p.y, p.z); this._s.set(sc, sc, sc);
      this._m.compose(this._p, this._q, this._s);
      this.trunks.setMatrixAt(i, this._m);
      const burning = p.state === 'burning';
      const gone = p.state === 'gone';
      _c.setHex(gone ? 0x1a1512 : burning ? 0x5a3a20 : 0xffffff);
      this.trunks.setColorAt(i, _c);
      // 叶片
      this._palmTop(p, top);
      for (const f of p.fr) {
        const fg = p.grow;
        const shrink = gone ? 0 : burning ? Math.max(0, p.burnT / 2.6) : 1;
        this._frondMatrix(m, top, f.yaw, f.pitch, f.len * sc * shrink * (fg < 1 ? easeOutBack(fg) : 1), sc * (gone ? 0.001 : 1), time, p.sway);
        this.fronds.setMatrixAt(fi, m);
        _c.setHex(burning ? 0xd9581f : gone ? 0x000000 : 0xffffff);
        this.fronds.setColorAt(fi, _c);
        fi++;
      }
      // 椰子
      for (let n = 0; n < 3; n++) {
        const a = n * 2.1 + p.rot;
        this._p.set(top.x + Math.cos(a) * 0.05 * sc, top.y - 0.04 * sc, top.z + Math.sin(a) * 0.05 * sc);
        const ns = gone || burning ? 0.0001 : sc;
        this._q.identity(); this._s.set(ns, ns, ns);
        this._m.compose(this._p, this._q, this._s);
        this.nuts.setMatrixAt(ni++, this._m);
      }
    }
    // 蕨类：复用叶片几何，更小更直立
    for (const f of this.ferns) {
      const g = f.grow < 1 ? easeOutBack(f.grow) : 1;
      const s = f.scale * Math.max(0.001, g);
      _v2.set(f.x, f.y, f.z);
      for (const fr of f.fr) {
        this._frondMatrix(m, _v2, fr.yaw, fr.pitch, s, s * 1.1, time, f.rot);
        this.fronds.setMatrixAt(fi, m);
        _c.setHex(0x9fe070);
        this.fronds.setColorAt(fi, _c);
        fi++;
      }
    }
    this.trunks.count = this.palms.length;
    this.nuts.count = this.palms.length * 3;
    this.fronds.count = fi;
    this.trunks.instanceMatrix.needsUpdate = true;
    this.fronds.instanceMatrix.needsUpdate = true;
    this.nuts.instanceMatrix.needsUpdate = true;
    if (this.trunks.instanceColor) this.trunks.instanceColor.needsUpdate = true;
    if (this.fronds.instanceColor) this.fronds.instanceColor.needsUpdate = true;
  }

  _refreshShrubs() {
    let i = 0;
    for (const s of this.shrubs) {
      const g = s.grow < 1 ? easeOutBack(s.grow) : 1;
      const sc = s.scale * Math.max(0.001, g);
      this._p.set(s.x, s.y + sc * 0.3, s.z);
      this._e.set(0, s.rot, 0); this._q.setFromEuler(this._e);
      this._s.set(sc, sc, sc);
      this._m.compose(this._p, this._q, this._s);
      this.shrubMesh.setMatrixAt(i, this._m);
      _c.setRGB(0.36 + s.tone * 0.12, 0.6 + s.tone * 0.08, 0.2);
      this.shrubMesh.setColorAt(i, _c);
      i++;
    }
    this.shrubMesh.count = i;
    this.shrubMesh.instanceMatrix.needsUpdate = true;
    if (this.shrubMesh.instanceColor) this.shrubMesh.instanceColor.needsUpdate = true;
  }

  _placeCrab(c) {
    this._p.set(c.x, this.ctx.terrain.h(c.x, c.z) + 0.002, c.z);
    this._e.set(0, c.heading, 0); this._q.setFromEuler(this._e);
    this._s.set(1.6, 1.6, 1.6);
    this._m.compose(this._p, this._q, this._s);
    const i = this.crabs.indexOf(c);
    this.crabMesh.setMatrixAt(i, this._m);
  }

  _addGull(i) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.gullGeo.body, this.mats.gull);
    body.castShadow = true;
    const wingL = new THREE.Mesh(this.gullGeo.wing, this.mats.gull);
    const wingR = new THREE.Mesh(this.gullGeo.wing, this.mats.gull);
    wingR.scale.x = -1;
    const beak = new THREE.Mesh(this.gullGeo.beak, this.mats.beak); beak.position.set(0, 0.0, 0.06);
    g.add(body, wingL, wingR, beak);
    this.world.add(g);
    this.gulls.push({ group: g, wingL, wingR, a: this.r(0, 6.283), r: this.r(3.5, 4.2), h: this.r(2.0, 2.9), w: this.r(0.32, 0.5), ph: this.r(0, 6) });
  }

  // ── 固定步长逻辑 ─────────────────────────────────────────────────────
  step(dt) {
    const T = this.ctx.terrain, L = this.ctx.lava, erupt = this.ctx.erupt, fx = this.ctx.fx;
    const V = T.V;
    const looking = (erupt.holding && erupt.pressure > 0.1) || erupt.active > 0.2;
    if (this.cheerT > 0) this.cheerT -= dt;

    // 木屋
    for (const h of this.huts) {
      if (h.state === 'ok' && (L.tempAt(h.x, h.z, 0.16) > 0.45 || L.depthAt(h.x, h.z) > 0.02)) this.igniteHut(h);
      if (h.state === 'burning') {
        h.burnT -= dt; h.burned += dt;
        if (h.burnT <= 0) {
          h.state = 'ruin'; h.glowU.value = 0;
          h.group.visible = false; h.ruin.visible = true;
          T.scorchAt(h.x, h.z, 0.3, 0.9);
          fx.smokeWisp(h.x, h.y + 0.1, h.z, 1.4, 0.8);
          this.ctx.ui.toast('一间木屋烧成了废墟', 'warn');
        }
      } else if (h.state === 'building') {
        h.buildT += dt;
        const t = Math.min(1, h.buildT / 0.9);
        h.group.scale.setScalar(h.scale * (0.2 + 0.8 * t * t));
        if (Math.floor(h.buildT / 0.22) !== Math.floor((h.buildT - dt) / 0.22) && t < 1) this.ctx.audio.knock();
        if (t >= 1) {
          h.state = 'ok'; h.group.scale.setScalar(h.scale);
          this.ctx.audio.bell();
          this.ctx.ui.toast('木屋重建好了', 'good');
          this.cheer(1.6);
        }
      }
    }
    // 棕榈：碰到热熔岩会烧
    for (const p of this.palms) {
      if (p.grow < 1) p.grow = Math.min(1, p.grow + dt / 0.9);
      if (p.state === 'ok' && L.tempAt(p.x, p.z, 0.12) > 0.45) this.ignitePalm(p);
      if (p.state === 'burning') {
        p.burnT -= dt;
        if (p.burnT <= 0) { p.state = 'gone'; T.scorchAt(p.x, p.z, 0.18, 0.8); fx.smokeWisp(p.x, p.y + 0.6, p.z, 1.2, 0.8); }
      }
    }
    for (const s of this.shrubs) if (s.grow < 1) s.grow = Math.min(1, s.grow + dt / 0.6);
    for (const f of this.ferns) if (f.grow < 1) f.grow = Math.min(1, f.grow + dt / 0.7);

    // 村民
    for (const v of this.villagers) {
      v.phase += dt * 9;
      let move = 0;
      const threat = L.tempAt(v.x, v.z, 0.55);
      if (threat > 0.4) {
        v.state = 'flee'; v.t = 1.0;
        v.fx = v.x - L.centroid.x; v.fz = v.z - L.centroid.z;
        const l = Math.hypot(v.fx, v.fz) || 1;
        v.fx /= l; v.fz /= l;
      } else if (v.state === 'flee') {
        v.t -= dt; if (v.t <= 0) v.state = 'idle', v.t = this.r(0.5, 1.5);
      }
      if (v.hop > 0) v.hop = Math.max(0, v.hop - dt * 2.2);
      if (this.cheerT > 0 && v.state !== 'flee') {
        v.state = 'cheer';
        if (Math.floor(this.cheerT / 0.42) !== Math.floor((this.cheerT + dt) / 0.42)) v.hop = 0.6;
      } else if (v.state === 'cheer') { v.state = 'idle'; v.t = 0.6; }

      if (v.state === 'flee') {
        move = 0.5;
      } else if (v.state !== 'cheer') {
        if (looking) {
          v.state = 'look';
          v.heading = Math.atan2(V.x - v.x, V.z - v.z);
        } else if (v.state === 'look') { v.state = 'idle'; v.t = this.r(0.3, 1); }
        else {
          v.t -= dt;
          if (v.state === 'idle' && v.t <= 0) {
            // 在木屋周围挑个目标
            for (let k = 0; k < 12; k++) {
              const a = this.r(0, 6.283), d = this.r(0.15, 0.95);
              const x = this.village.x + Math.cos(a) * d, z = this.village.z + Math.sin(a) * d;
              if (this._validVillagerPos(x, z)) { v.tx = x; v.tz = z; break; }
            }
            v.state = 'walk';
          } else if (v.state === 'walk') {
            const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz);
            if (d < 0.03) { v.state = 'idle'; v.t = this.r(1.2, 4.5); }
            else {
              move = 0.16;
              v.heading = Math.atan2(dx, dz);
              const nx = v.x + (dx / d) * move * dt, nz = v.z + (dz / d) * move * dt;
              if (this._validVillagerPos(nx, nz)) { v.x = nx; v.z = nz; } else { v.state = 'idle'; v.t = 0.4; }
            }
          }
        }
      }
      if (v.state === 'flee') {
        const nx = v.x + v.fx * move * dt, nz = v.z + v.fz * move * dt;
        if (this._validVillagerPos(nx, nz)) { v.x = nx; v.z = nz; }
        else { v.fx = -v.fx; v.fz = -v.fz; }
        v.heading = Math.atan2(v.fx, v.fz);
      }
    }

    // 螃蟹：沿着沙滩横向爬
    for (const c of this.crabs) {
      if (!this.ctx.ui.state.critters) continue;
      c.t -= dt;
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
      if (c.t <= 0 && d < 0.02) {
        for (let k = 0; k < 10; k++) {
          const a = this.r(0, 6.283), dd = this.r(0.25, 0.8);
          const x = c.x + Math.cos(a) * dd, z = c.z + Math.sin(a) * dd, h = T.h(x, z);
          if (h > 0.035 && h < 0.085 && T.flat(x, z) > 0.9) { c.tx = x; c.tz = z; break; }
        }
        c.t = this.r(1.2, 3.5); c.speed = 0.22;
      } else if (d >= 0.02) {
        const sp = c.speed * dt;
        const nx = c.x + (dx / d) * Math.min(sp, d), nz = c.z + (dz / d) * Math.min(sp, d);
        if (T.h(nx, nz) > 0.02) { c.x = nx; c.z = nz; } else c.t = 0;
        c.heading = Math.atan2(dx, dz);
      }
    }
  }

  // ── 每帧视觉 ─────────────────────────────────────────────────────────
  update(dt, time) {
    this.time = time;
    const fx = this.ctx.fx, audio = this.ctx.audio;
    let crackle = 0;
    for (const h of this.huts) {
      if (h.state === 'burning') {
        crackle += 1;
        const flick = 0.6 + 0.4 * Math.sin(time * 31 + h.x * 7) * Math.sin(time * 17.3);
        h.glowU.value = flick * 1.4 + Math.min(1, h.burned) * 0.8;
        h.fireAcc += dt * 34;
        while (h.fireAcc >= 1) {
          h.fireAcc -= 1;
          const a = this.rng() * 6.283, d = this.rng() * 0.17 * h.scale;
          fx.fire(h.x + Math.cos(a) * d, h.y + 0.12 * h.scale + this.rng() * 0.22 * h.scale, h.z + Math.sin(a) * d, 1.15 * h.scale);
          if (this.rng() < 0.22) fx.smokeWisp(h.x, h.y + 0.32 * h.scale, h.z, 1.3 * h.scale, 0.75);
          if (this.rng() < 0.1) fx.ember(h.x, h.y + 0.2, h.z);
        }
      }
    }
    for (const p of this.palms) {
      if (p.state === 'burning') {
        crackle += 0.6;
        p.fireAcc += dt * 26;
        const top = this._palmTop(p, _v1);
        while (p.fireAcc >= 1) {
          p.fireAcc -= 1;
          const a = this.rng() * 6.283, d = this.rng() * 0.3 * p.scale;
          fx.fire(top.x + Math.cos(a) * d, top.y - 0.1 + this.rng() * 0.18, top.z + Math.sin(a) * d, 1.0 * p.scale);
          if (this.rng() < 0.2) fx.smokeWisp(top.x, top.y + 0.1, top.z, 1.1 * p.scale, 0.7);
        }
      }
    }
    audio.setLoop('crackle', Math.min(1, crackle));

    // 村民姿态
    for (const v of this.villagers) {
      const walking = v.state === 'walk' || v.state === 'flee';
      const bob = walking ? Math.abs(Math.sin(v.phase)) * (v.state === 'flee' ? 0.02 : 0.012) : Math.sin(v.phase * 0.25) * 0.002;
      const hop = v.hop > 0 ? Math.sin((0.6 - v.hop) / 0.6 * Math.PI) * 0.07 : 0;
      const y = this.ctx.terrain.h(v.x, v.z);
      v.group.position.set(v.x, y + bob + hop, v.z);
      const ta = v.heading;
      let da = ta - v.group.rotation.y;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      v.group.rotation.y += da * Math.min(1, dt * 10);
      v.head.rotation.x = v.state === 'look' ? -0.55 : v.state === 'cheer' ? -0.35 : 0;
    }
    // 螃蟹
    if (this.ctx.ui.state.critters) {
      this.crabMesh.visible = true;
      for (const c of this.crabs) this._placeCrab(c);
      this.crabMesh.instanceMatrix.needsUpdate = true;
    } else this.crabMesh.visible = false;
    // 海鸥
    const gullsOn = this.ctx.ui.state.critters;
    for (const g of this.gulls) {
      g.group.visible = gullsOn;
      if (!gullsOn) continue;
      g.a += g.w * dt;
      const x = Math.cos(g.a) * g.r, z = Math.sin(g.a) * g.r;
      const y = g.h + Math.sin(time * 0.7 + g.ph) * 0.18;
      g.group.position.set(x, y, z);
      g.group.rotation.set(0, -g.a - Math.PI / 2, 0.25 * Math.sign(g.w), 'YXZ');
      const flap = Math.sin(time * 9 + g.ph) * (0.5 + 0.2 * Math.sin(time * 0.9));
      g.wingL.rotation.z = flap; g.wingR.rotation.z = -flap;
    }
    // 棕榈随风轻摆（生长中的每帧更新）
    this._refreshPalms(time);
    this._refreshShrubs();
  }
}

const _q2 = new THREE.Quaternion(), _Z = new THREE.Vector3(0, 0, 1);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m1 = new THREE.Matrix4(), _c = new THREE.Color();
