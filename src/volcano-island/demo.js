// 演示模式：?demo=1 或 #demo。无界面、无光标、不创建 AudioContext、固定质量、默认镜头。
// 真实时间驱动固定步长；每 4.0 秒从一个快照原样重来，所以每次循环完全一致。
import { STEP, makeRng, ss } from './core.js';

const PERIOD = 4.0;

export class Demo {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.loop = -1;
    this.stepCount = 0;
    this.startMs = 0;
    this.firstFrame = true;
    this.stats = {};
  }

  start() {
    const a = this.app;
    this.snap = {
      T: a.terrain.T.slice(), land: a.terrain.land.slice(), newLand: a.terrain.newLandCells,
      basalt: a.terrain.basalt.slice(), scorch: a.terrain.scorch.slice(),
      wu: a.water.u.slice(), wup: a.water.up.slice(),
      villagers: a.life.villagers.map((v) => ({ x: v.x, z: v.z, tx: v.tx, tz: v.tz, state: v.state, t: v.t, heading: v.heading, hop: 0 })),
    };
    this.active = true;
  }

  restore() {
    const a = this.app;
    a.terrain.T.set(this.snap.T); a.terrain.land.set(this.snap.land); a.terrain.newLandCells = this.snap.newLand;
    a.terrain.basalt.set(this.snap.basalt); a.terrain.scorch.set(this.snap.scorch);
    a.terrain.dirty = true;
    a.water.u.set(this.snap.wu); a.water.up.set(this.snap.wup); a.water.un.fill(0);
    a.lava.reset(); a.lava.coolBoost = 1;
    a.erupt.reset(); a.erupt.ashT = 0; a.erupt.lavaT = 0;
    // 所有随机源回到同一个种子，然后复位
    const seed = 4407;
    a.rng = makeRng(seed).next;
    a.fx.setRandom(makeRng(seed + 1).next);
    a.erupt.setRandom(makeRng(seed + 2).next);
    a.life.setRandom(makeRng(seed + 3).next);
    a.props.setRandom(makeRng(seed + 4).next);
    a.props.reset();
    a.life.villagers.forEach((v, i) => Object.assign(v, this.snap.villagers[i], { phase: 0 }));
    a.life.cheerT = 0;
    for (const p of a.life.palms) { p.state = 'ok'; p.burnT = 0; p.fireAcc = 0; }
    for (const h of a.life.huts) { if (h.state !== 'ok') { h.state = 'ok'; h.group.visible = true; h.ruin.visible = false; h.glowU.value = 0; h.group.scale.setScalar(h.scale); } }
    a.fx.clear();
    a.dragon.place(); a.dragon.state = 'sleep'; a.dragon.path = null;
    a.simT = 0; a.time = 0;
    a.water.calm = 1;
    U_RESET(a);
    this.flags = { erupted: false, calmed: false };
    this.stats = { seaContact: -1, firstLand: -1, landCells: 0 };
  }

  // 每帧：按真实时间推进固定步长
  frame() {
    const a = this.app;
    if (this.freeze) return;                 // 回归脚本 seek 之后停住
    const now = performance.now();
    if (this.firstFrame) { this.firstFrame = false; this.startMs = now; }
    const elapsed = Math.max(0, (now - this.startMs) / 1000);
    const tc = elapsed % PERIOD;
    const loop = Math.floor(elapsed / PERIOD);
    if (loop !== this.loop) { this.restore(); this.loop = loop; this.stepCount = 0; }
    let target = Math.floor(tc / STEP);
    if (target - this.stepCount > 10) { this.stepCount = target - 10; }   // 帧率太低：丢弃，避免追帧爆炸
    let n = 0;
    while (this.stepCount < target && n < 10) {
      a.step(STEP);
      this.script(this.stepCount * STEP);
      this.stepCount++;
      n++;
    }
    a.time = tc;
    a.perFrame(Math.min(0.1, 1 / 15));
  }

  // 时间线
  script(t) {
    const a = this.app, f = this.flags;
    // 0.0–0.8 一只看不见的手在岛前海面划出弯曲尾流
    if (t <= 0.8 + 1e-6) {
      const u0 = Math.max(0, (t - STEP) / 0.8), u1 = Math.min(1, t / 0.8);
      const P = (u, out) => { const v = 1 - u; out.x = v * v * -2.3 + 2 * v * u * 0.1 + u * u * 2.9; out.z = v * v * 4.15 + 2 * v * u * 2.7 + u * u * 3.95; return out; };
      const p0 = P(u0, {}), p1 = P(u1, {});
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z), n = Math.max(1, Math.ceil(len / 0.025));
      for (let i = 1; i <= n; i++) { const k = i / n; a.water.dent(p0.x + (p1.x - p0.x) * k, p0.z + (p1.z - p0.z) * k, 0.013, 0.085); }
    }
    // 0.8–1.5 轰鸣：颤动、烟变暗、岩浆室变亮、村民抬头
    if (t > 0.8 && t <= 1.5 + 1e-6) {
      a.erupt.holding = true;
      a.erupt.pressure = ss(0.8, 1.5, t) * 0.8;
    } else if (a.erupt.holding && t > 1.5) a.erupt.holding = false;
    // 1.5 中等喷发
    if (t >= 1.5 - 1e-6 && !f.erupted) { f.erupted = true; a.erupt.pressure = 0.68; a.erupt.erupt(0.68); a.erupt.lavaRate *= 0.5; }   // 演示只要一小片新陆地
    // 3.2 蒸汽变薄、熔岩变暗、海面恢复平静
    if (t >= 3.2 && !f.calmed) { f.calmed = true; a.lava.coolBoost = 3; a.erupt.lavaT = 0; a.erupt.ashT = 0; a.water.calm = 0.965; }
  }

  // 供回归：直接跑到某一时刻
  seek(t) {
    this.freeze = true;
    this.restore();
    this.loop = 0;
    const target = Math.round(t / STEP);
    this.stepCount = 0;
    for (let i = 0; i < target; i++) { this.app.step(STEP); this.script(i * STEP); this.stepCount = i + 1; }
    this.app.time = target * STEP;
    return this.stats;
  }
}

function U_RESET(a) {
  a.setTime(0.345);
  a.setWind(8);
}
