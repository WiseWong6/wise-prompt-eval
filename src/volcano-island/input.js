// 输入：工具手势（尾流/水花/戳/蓄压/抓投/挖掘/降雨/种植）、OrbitControls 配置、键盘、光标拾取。
import * as THREE from 'three/webgpu';
import { TANK, Y_BOT, Y_TOP } from './core.js';
import { CAVE } from './tank.js';

const CARRY_Y = 0.2;
const RAIN_Y = 2.95;

export class Input {
  constructor(app) {
    this.app = app;
    this.canvas = document.getElementById('view');
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._v3 = new THREE.Vector3();
    this.cursor = { x: -1, y: -1, moved: false, hit: null, wx: 0, wz: 0, lx: 0, lz: 0, hasWater: false, down: false };
    this.drag = null;
    this.raining = false;
    this.rainPos = new THREE.Vector3(0, RAIN_Y, 3.4);
    this.rainTarget = new THREE.Vector3(0, RAIN_Y, 3.4);
    this.rainFar = true;
    this.history = [];
    this.wakeT = 0;
    this._bind();
  }

  attach(controls) {
    // 左键环绕（Shift/Ctrl + 左键由 OrbitControls 原生转成平移），中键平移，右键环绕；单指环绕，双指捏合缩放 + 平移
    this.ctrl = controls;
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  }

  // ── 拾取 ─────────────────────────────────────────────────────────────
  pick(cx, cy) {
    const cam = this.app.camera;
    this.ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    this.ray.setFromCamera(this.ndc, cam);
    const r = this.ray.ray, o = r.origin, d = r.direction;
    const app = this.app, T = app.terrain;
    // 小龙
    const cave = this._v.set(CAVE.x, CAVE.y - 0.04, TANK - 0.18).sub(o);
    const tc = cave.dot(d);
    if (tc > 0 && Math.sqrt(Math.max(0, cave.lengthSq() - tc * tc)) < 0.55) return { type: 'dragon' };
    // 可抓的道具
    if (app.ui.state.tool === 'hand') {
      const it = app.props.pick(r);
      if (it) return { type: 'prop', item: it, x: it.x, z: it.z };
    }
    // 村民
    let bestV = null, bt = Infinity;
    for (const v of app.life.villagers) {
      const p = this._v2.set(v.x, T.h(v.x, v.z) + 0.1, v.z).sub(o);
      const t = p.dot(d);
      if (t < 0) continue;
      if (Math.sqrt(Math.max(0, p.lengthSq() - t * t)) < 0.1 && t < bt) { bt = t; bestV = v; }
    }
    const hit = this._march(o, d);
    if (bestV && (!hit || bt < hit.t)) return { type: 'villager', v: bestV };
    if (!hit) return { type: 'none' };
    if (hit.type === 'terrain' && hit.h > 1.8 && Math.hypot(hit.x - T.V.x, hit.z - T.V.z) < 0.62) return { ...hit, type: 'crater' };
    return hit;
  }

  // 沿射线步进高度场；先撞到剖切面/水体侧面就停
  _march(o, d) {
    const T = this.app.terrain;
    let t0 = 0, t1 = 90;
    const slabs = [[o.x, d.x], [o.z, d.z]];
    for (const [ov, dv] of slabs) {
      if (Math.abs(dv) < 1e-6) { if (Math.abs(ov) > TANK) return null; continue; }
      let a = (-TANK - ov) / dv, b = (TANK - ov) / dv;
      if (a > b) { const s = a; a = b; b = s; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    }
    if (t0 > t1) return null;
    const p = this._v3;
    p.copy(o).addScaledVector(d, t0);
    {
      const h = T.h(p.x, p.z);
      if (p.y < Y_BOT - 0.2) return null;                        // 底座以下
      if (p.y < h) return { type: 'strata', t: t0, x: p.x, z: p.z, h };
      if (p.y < 0 && h < 0) return { type: 'side', t: t0, x: p.x, z: p.z, h };   // 水体切面
    }
    const step = 0.03;
    let prev = t0;
    for (let t = t0 + step; t <= t1; t += step, prev = t) {
      p.copy(o).addScaledVector(d, t);
      if (p.y <= T.h(p.x, p.z)) {
        let lo = prev, hi = t;
        for (let i = 0; i < 12; i++) {
          const m = (lo + hi) / 2;
          p.copy(o).addScaledVector(d, m);
          if (p.y <= T.h(p.x, p.z)) hi = m; else lo = m;
        }
        p.copy(o).addScaledVector(d, hi);
        const h = T.h(p.x, p.z);
        const g = { x: p.x, z: p.z, h };
        if (h < 0 && Math.abs(d.y) > 1e-6) {
          const tz = (0 - o.y) / d.y;
          if (tz > 0 && tz >= t0 - 1e-3) {
            const w = o.clone().addScaledVector(d, tz);
            return { type: 'water', t: tz, x: w.x, z: w.z, h: 0, ground: g };
          }
        }
        return { type: 'terrain', t: hi, x: p.x, z: p.z, h, point: p.clone() };
      }
    }
    return null;
  }

  planePoint(cx, cy, y, out) {
    this.ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.app.camera);
    const plane = this._plane || (this._plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    plane.constant = -y;
    return this.ray.ray.intersectPlane(plane, out);
  }

  // ── 事件 ─────────────────────────────────────────────────────────────
  _bind() {
    const w = window;
    // 捕获阶段先于 OrbitControls：决定这一次按下是工具手势还是环绕
    w.addEventListener('pointerdown', (e) => this.onDown(e), true);
    w.addEventListener('pointermove', (e) => this.onMove(e));
    w.addEventListener('pointerup', (e) => this.onUp(e));
    w.addEventListener('pointercancel', (e) => this.onCancel(e));
    w.addEventListener('blur', () => this.onCancel());
    w.addEventListener('keydown', (e) => this.onKey(e, true));
    w.addEventListener('keyup', (e) => this.onKey(e, false));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerleave', () => { this.cursor.inside = false; });
  }

  onDown(e) {
    if (e.target !== this.canvas) return;
    const app = this.app;
    app.firstGesture();
    // 第二根手指按下：结束单指的工具手势，把第一根手指补交给 OrbitControls，改做双指缩放/平移
    if (this.drag && e.pointerType === 'touch' && !this._synthetic) {
      const f = { id: this.drag.id, x: this.drag.lastX, y: this.drag.lastY };
      this._endGesture();
      try {
        this._synthetic = true;
        this.canvas.dispatchEvent(new PointerEvent('pointerdown', {
          pointerId: f.id, clientX: f.x, clientY: f.y, pointerType: 'touch', isPrimary: true,
          button: 0, buttons: 1, bubbles: true, cancelable: true,
        }));
      } catch (err) { /* 忽略 */ }
      this._synthetic = false;
      return;                                             // 不拦截：真正的第二个 pointerdown 继续传给 OrbitControls
    }
    if (this._synthetic) return;
    if (app.ui.state.cinema) { app.setCinema(false); }
    if (e.button !== 0) return;
    const hit = this.pick(e.clientX, e.clientY);
    const tool = app.ui.state.tool;
    let mode = 'orbit';
    if (tool === 'dig') mode = 'dig';
    else if (tool === 'rain') mode = 'rain';
    else if (hit.type === 'crater') mode = 'erupt';
    else if (hit.type === 'dragon') mode = 'wake';
    else if (hit.type === 'prop') mode = 'carry';
    this.drag = { x0: e.clientX, y0: e.clientY, lastX: e.clientX, lastY: e.clientY, t0: performance.now(), id: e.pointerId, mode, hit, moved: false };
    this.cursor.x = e.clientX; this.cursor.y = e.clientY; this.cursor.down = true; this.cursor.inside = true;
    if (mode === 'orbit') return;                       // 左键拖动环绕：交给 OrbitControls
    e.stopPropagation();
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    document.body.classList.add('dragging');
    if (mode === 'erupt') app.erupt.start();
    else if (mode === 'carry') {
      app.props.grab(hit.item);
      const p = this.planePoint(e.clientX, e.clientY, CARRY_Y, this._v);
      this.history = [{ x: p ? p.x : hit.x, z: p ? p.z : hit.z, t: performance.now() }];
    } else if (mode === 'dig') {
      app.dig(hit.x, hit.z, hit.x, hit.z);
      this.lastDig = { x: hit.x, z: hit.z };
    } else if (mode === 'rain') {
      this.raining = true;
      const p = this.planePoint(e.clientX, e.clientY, 0, this._v);
      if (p) { this.rainTarget.set(p.x, RAIN_Y, p.z); if (this.rainPos.lengthSq() < 0.01 || this.rainFar) this.rainPos.copy(this.rainTarget); }
    }
  }

  onMove(e) {
    const c = this.cursor;
    c.x = e.clientX; c.y = e.clientY; c.inside = e.target === this.canvas || !!this.drag;
    c.moved = true;
    const d = this.drag;
    if (!d) return;
    d.lastX = e.clientX; d.lastY = e.clientY;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 6) d.moved = true;
    if (d.mode === 'carry') {
      const p = this.planePoint(e.clientX, e.clientY, CARRY_Y, this._v);
      if (p) {
        const now = performance.now();
        this.history.push({ x: p.x, z: p.z, t: now });
        while (this.history.length > 2 && now - this.history[0].t > 140) this.history.shift();
      }
    } else if (d.mode === 'dig' || d.mode === 'rain') {
      const hit = this.pick(e.clientX, e.clientY);
      if (d.mode === 'dig' && (hit.type === 'terrain' || hit.type === 'water' || hit.type === 'crater')) {
        const g = hit.type === 'water' ? hit.ground : hit;
        const from = this.lastDig || g;
        if (Math.hypot(g.x - from.x, g.z - from.z) > 0.025) { this.app.dig(from.x, from.z, g.x, g.z); this.lastDig = { x: g.x, z: g.z }; }
      } else if (d.mode === 'rain') {
        const p = this.planePoint(e.clientX, e.clientY, 0, this._v);
        if (p) this.rainTarget.set(p.x, RAIN_Y, p.z);
      }
    }
  }

  onUp(e) {
    const d = this.drag;
    if (!d || (e && e.pointerId !== d.id)) return;
    this.drag = null;
    this.cursor.down = false;
    document.body.classList.remove('dragging');
    const app = this.app;
    const isClick = !d.moved && performance.now() - d.t0 <= 450;
    try { this.canvas.releasePointerCapture(d.id); } catch (err) { /* 忽略 */ }
    if (d.mode === 'orbit') {
      if (isClick && e && e.type === 'pointerup') this.click(this.pick(e.clientX, e.clientY));
    } else if (d.mode === 'erupt') app.erupt.stop();
    else if (d.mode === 'wake') { if (isClick) app.dragon.click(); }
    else if (d.mode === 'carry') {
      if (isClick) app.props.dropHeld();
      else {
        // 用最近的指针轨迹算投掷速度
        const h = this.history, now = performance.now();
        let ref = h[0];
        for (const s of h) { if (now - s.t <= 130) { ref = s; break; } }
        const cur = this.planePoint(e.clientX, e.clientY, CARRY_Y, this._v);
        const last = h[h.length - 1];
        const dt = Math.max(0.016, (now - ref.t) / 1000);
        const ex = cur ? cur.x : last.x, ez = cur ? cur.z : last.z;
        const vx = (ex - ref.x) / dt, vz = (ez - ref.z) / dt;
        app.props.throwHeld(vx, 0, vz);
      }
    } else if (d.mode === 'rain') this.raining = false;
  }

  // 结束当前工具手势（松开熔岩蓄压、放下手里的东西、停雨）
  _endGesture() {
    const d = this.drag;
    this.drag = null; this.raining = false;
    document.body.classList.remove('dragging');
    if (d && d.mode === 'erupt') this.app.erupt.stop();
    if (d && d.mode === 'carry') this.app.props.dropHeld();
  }

  onCancel(e) {
    const d = this.drag;
    if (!d) return;
    if (e && e.pointerId !== undefined && e.pointerId !== d.id) return;
    try { this.canvas.releasePointerCapture(d.id); } catch (err) { /* 忽略 */ }
    this._endGesture();
  }

  // 短点击：水花、戳村民、种植 / 重建
  click(hit) {
    const app = this.app;
    const tool = app.ui.state.tool;
    if (tool === 'plant') {
      if (hit.type === 'villager') { app.life.poke(hit.v.x, hit.v.z); return; }
      if (hit.type === 'terrain' || hit.type === 'crater' || hit.type === 'water' || hit.type === 'strata' || hit.type === 'side') {
        const g = hit.type === 'water' ? hit.ground : hit;
        if (app.life.tryRebuild(g.x, g.z)) return;
        const r = app.life.plantAt(g.x, g.z);
        if (r === 'water') { app.water.splash(hit.x, hit.z, 0.03, 0.13); app.fx.splash(hit.x, hit.z, 0, 0.9); app.sound.splash(0.9); }
      }
      return;
    }
    if (hit.type === 'water') {
      app.water.splash(hit.x, hit.z, 0.036, 0.14);
      app.fx.splash(hit.x, hit.z, 0, 1.0);
      app.sound.splash(1);
      app.life.scare(hit.x, hit.z, 0.4);
    } else if (hit.type === 'villager') app.life.poke(hit.v.x, hit.v.z);
    else if (hit.type === 'terrain') app.sound.thud(0.15);
  }

  onKey(e, down) {
    const app = this.app;
    if (e.key === 'Shift') { this.shift = down; return; }
    if (!down) {
      if (e.code === 'KeyE') app.erupt.stop();
      return;
    }
    app.firstGesture();
    const st = app.ui.state;
    if (e.repeat && !e.code.startsWith('Arrow') && !['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(e.code)) return;
    switch (e.code) {
      case 'KeyE': app.erupt.start(); break;
      case 'KeyP': app.spawnDrop('pebble'); break;
      case 'KeyO': app.spawnDrop('coconut'); break;
      case 'KeyB': app.spawnDrop('boulder'); break;
      case 'Space': e.preventDefault(); app.togglePause(); break;
      case 'KeyR': app.resetIsland(); break;
      case 'KeyN': app.newIsland(); break;
      case 'KeyM': app.toggleMute(); break;
      case 'KeyS': app.setSlow(!st.slow); break;
      case 'KeyC': app.setCinema(!st.cinema); break;
      case 'KeyX': app.setGlow(!st.glow); break;
      case 'KeyK': app.setCritters(!st.critters); break;
      case 'Digit1': app.setTool('hand'); break;
      case 'Digit2': app.setTool('dig'); break;
      case 'Digit3': app.setTool('rain'); break;
      case 'Digit4': app.setTool('plant'); break;
      case 'Digit0': case 'Numpad0': app.camReset(); break;
      case 'Equal': case 'NumpadAdd': app.camZoom(1.25); break;
      case 'Minus': case 'NumpadSubtract': app.camZoom(1 / 1.25); break;
      case 'ArrowLeft': e.preventDefault(); if (this.shift) app.camOrbit(Math.PI / 16); else app.camPan(-1, 0); break;
      case 'ArrowRight': e.preventDefault(); if (this.shift) app.camOrbit(-Math.PI / 16); else app.camPan(1, 0); break;
      case 'ArrowUp': e.preventDefault(); if (this.shift) app.camPolar(-0.08); else app.camPan(0, -1); break;
      case 'ArrowDown': e.preventDefault(); if (this.shift) app.camPolar(0.08); else app.camPan(0, 1); break;
    }
  }

  // ── 每帧：光标尾流、雨滴、落点效果 ────────────────────────────────────
  update(dt) {
    const app = this.app, c = this.cursor;
    const mode = this.drag ? this.drag.mode : 'orbit';
    // 光标在海上移动：划出尾流
    if (c.inside && c.moved && !app.ui.state.cinema) {
      c.moved = false;
      const hit = this.pick(c.x, c.y);
      c.hit = hit;
      if (app.ui.state.tool === 'hand' && (mode === 'orbit' || mode === 'erupt' || mode === 'wake')) {
        if (hit.type === 'water' && c.hasWater) {
          const len = Math.hypot(hit.x - c.wx, hit.z - c.wz);
          if (len < 0.8 && len > 1e-4) {
            const n = Math.max(1, Math.ceil(len / 0.03));
            for (let i = 1; i <= n; i++) {
              const t = i / n;
              app.water.dent(c.wx + (hit.x - c.wx) * t, c.wz + (hit.z - c.wz) * t, 0.0075, 0.065);
            }
            this.wakeT -= dt;
            if (len / Math.max(dt, 1e-3) > 0.9 && this.wakeT <= 0) { this.wakeT = 0.11; app.sound.wake(); }
          }
          c.wx = hit.x; c.wz = hit.z;
        } else if (hit.type === 'water') { c.wx = hit.x; c.wz = hit.z; }
        c.hasWater = hit.type === 'water';
      } else c.hasWater = false;
    }

    // 雨
    if (this.raining) {
      this.rainPos.lerp(this.rainTarget, Math.min(1, dt * 9));
      this.rainFar = false;
      const n = Math.min(14, Math.round(dt * 230) + (Math.random() < (dt * 230 % 1) ? 1 : 0));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 0.62;
        const x = this.rainPos.x + Math.cos(a) * r, z = this.rainPos.z + Math.sin(a) * r;
        const g = app.terrain.h(x, z);
        app.fx.rain(x, RAIN_Y - 0.15 - Math.random() * 0.1, z, Math.max(g, 0));
      }
      app.sound.setLoop('rain', 1);
    } else {
      app.sound.setLoop('rain', 0);
      if (!this.drag) this.rainFar = true;
    }
    app.fx.setCloud(this.rainPos.x, this.rainPos.y, this.rainPos.z, this.raining, 0, 0);

    // 雨滴落点：海面细小波纹、冷却熔岩、扑灭刚起火的木屋
    const hits = app.fx.puff.hits;
    if (hits.length) {
      const T = app.terrain;
      for (let i = 0; i < hits.length; i += 2) {
        const x = hits[i], z = hits[i + 1];
        if (T.h(x, z) < 0) app.water.dent(x, z, 0.0016, 0.035);
        app.lava.rainAt(x, z, 0.09, 0.9);
        app.life.rainOn(x, z);
      }
      hits.length = 0;
    }
  }
}
