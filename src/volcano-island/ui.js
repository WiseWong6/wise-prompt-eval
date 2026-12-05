// 界面接线：Island 卡片、工具、滑块、开关、镜头栏、提示条、顶部提示、×N 弹窗。
import { projectToScreen, storeSet } from './core.js';

const HINTS = {
  hand: '划过海面。打个水漂。按住火山口。拖动来旋转视角。',
  dig: '挖出一条沟渠。熔岩会沿着它流动。',
  rain: '按住降雨。冷却熔岩。',
  plant: '点击岩石或沙地，让植物生长。拖动来旋转视角。',
};

export class UI {
  constructor(app) {
    this.app = app;
    this.state = { tool: 'hand', drop: 'pebble', time: 0.34, wind: 8, sound: 0.7, critters: true, glow: true, slow: false, cinema: false, paused: false };
    this.$ = (id) => document.getElementById(id);
    this.els = {
      land: this.$('land-pct'), bar: this.$('land-bar'), mini: this.$('card-mini'), huts: this.$('huts-count'),
      ring: this.$('ring'), fill: this.$('erupt-fill'), hint: this.$('hint'), best: this.$('best'),
      cz: this.$('cz-val'), toasts: this.$('toasts'), popups: this.$('popups'), card: this.$('card'),
      head: this.$('card-head'), pause: this.$('btn-pause'), howto: this.$('howto'), howtoBtn: this.$('howto-btn'),
      vTime: this.$('v-time'), vWind: this.$('v-wind-n'), windArrow: this.$('wind-arrow'), vSound: this.$('v-sound'),
      soundOn: this.$('ic-sound-on'), soundOff: this.$('ic-sound-off'), soundLabel: this.$('sound-label'),
    };
    this._bind();
    this._lastPct = -1; this._lastHuts = -1; this._popups = [];
    this.setBest(0);
  }

  _press(el, fn) {
    el.addEventListener('click', (e) => { e.preventDefault(); el.blur(); fn(e); });
  }

  _bind() {
    const app = this.app, st = this.state, $ = this.$;
    // 工具
    for (const b of document.querySelectorAll('[data-tool]')) {
      this._press(b, () => app.setTool(b.dataset.tool));
    }
    // 投放
    for (const b of document.querySelectorAll('[data-drop]')) {
      this._press(b, () => app.setDrop(b.dataset.drop));
    }
    // 按住喷发
    const eb = this.$('btn-erupt');
    const start = (e) => { e.preventDefault(); app.firstGesture(); app.erupt.start(); };
    const stop = (e) => { if (e) e.preventDefault(); app.erupt.stop(); eb.blur(); };
    eb.addEventListener('pointerdown', start);
    eb.addEventListener('pointerup', stop);
    eb.addEventListener('pointercancel', stop);
    eb.addEventListener('pointerleave', () => { if (app.erupt.holding) app.erupt.stop(); });
    eb.addEventListener('contextmenu', (e) => e.preventDefault());
    // 滑块
    const sl = (id, fn) => {
      const el = $(id);
      const upd = () => { const min = +el.min, max = +el.max; el.style.setProperty('--p', ((+el.value - min) / (max - min) * 100).toFixed(1) + '%'); };
      el.addEventListener('input', () => { upd(); fn(+el.value); });
      el.addEventListener('change', () => el.blur());
      upd();
      el._sync = upd;
    };
    sl('sl-time', (v) => { st.time = v; this.setTimeLabel(v); app.setTime(v); });
    sl('sl-wind', (v) => { st.wind = v; this.els.vWind.textContent = String(Math.round(v)); app.setWind(v); });
    sl('sl-sound', (v) => { st.sound = v / 100; this.els.vSound.textContent = Math.round(v) + '%'; app.setSound(v / 100); });
    // 开关
    const tg = (id, key, fn) => {
      const el = $(id);
      el.addEventListener('change', () => { st[key] = el.checked; el.blur(); fn(el.checked); });
    };
    tg('tg-critters', 'critters', (v) => app.setCritters(v));
    tg('tg-glow', 'glow', (v) => app.setGlow(v));
    tg('tg-slow', 'slow', (v) => app.setSlow(v));
    tg('tg-cinema', 'cinema', (v) => app.setCinema(v));
    // 按钮
    this._press(this.$('btn-reset'), () => app.resetIsland());
    this._press(this.$('btn-new'), () => app.newIsland());
    this._press(this.$('btn-pause'), () => app.togglePause());
    this._press(this.$('btn-sound'), () => app.toggleMute());
    this._press(this.els.head, () => { this.els.card.classList.toggle('collapsed'); });
    this._press(this.els.howtoBtn, () => {
      const closed = this.els.howto.classList.toggle('closed');
      this.els.howtoBtn.setAttribute('aria-expanded', String(!closed));
    });
    // 镜头栏
    this._press(this.$('cz-out'), () => app.camZoom(1 / 1.3));
    this._press(this.$('cz-in'), () => app.camZoom(1.3));
    this._press(this.$('c-rot-l'), () => app.camOrbit(Math.PI / 4));
    this._press(this.$('c-rot-r'), () => app.camOrbit(-Math.PI / 4));
    this._press(this.$('c-reset'), () => app.camReset());
  }

  // 供外部同步开关状态（键盘操作）
  syncToggle(id, value) {
    const el = this.$(id);
    if (el && el.checked !== value) el.checked = value;
  }
  syncSlider(id, value) { const el = this.$(id); if (el && +el.value !== value) { el.value = String(value); el._sync && el._sync(); } }

  setTimeLabel(t) {
    const mins = Math.round(t * 24 * 60) % (24 * 60);
    this.els.vTime.textContent = String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  }
  setWindArrow(deg) { this.els.windArrow.style.transform = `rotate(${deg.toFixed(0)}deg)`; }

  setTool(t) {
    this.state.tool = t;
    for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === t);
    document.body.className = document.body.className.replace(/tool-\w+/g, '').trim();
    document.body.classList.add('tool-' + t);
    this.els.hint.textContent = HINTS[t] || HINTS.hand;
  }
  setDrop(d) {
    this.state.drop = d;
    for (const b of document.querySelectorAll('[data-drop]')) b.classList.toggle('on', b.dataset.drop === d);
  }
  setBest(n) { this.els.best.textContent = '×' + n; storeSet('volcano.bestSkim', String(n)); }
  setPaused(p) {
    this.state.paused = p;
    document.body.classList.toggle('paused', p);
    this.els.pause.textContent = p ? '继续' : '暂停';
  }
  setMuted(m) {
    this.els.soundOn.style.display = m ? 'none' : '';
    this.els.soundOff.style.display = m ? '' : 'none';
    this.els.soundLabel.textContent = m ? 'MUTED' : 'SOUND';
  }
  setRendererLabel(txt) { document.getElementById('render-label').textContent = txt; }

  updateLand(pct) {
    const p = Math.round(pct * 100);
    if (p === this._lastPct) return;
    this._lastPct = p;
    this.els.land.textContent = p + '%';
    this.els.mini.textContent = p + '%';
    this.els.bar.style.width = pct * 100 + '%';
    this.els.land.classList.toggle('done', p >= 100);
  }
  updateHuts(n) {
    if (n === this._lastHuts) return;
    this._lastHuts = n;
    this.els.huts.textContent = String(n);
  }
  setZoom(pct) { this.els.cz.textContent = Math.round(pct) + '%'; }
  setPressure(p) {
    this.els.ring.style.strokeDashoffset = String(88 * (1 - p));
    this.els.fill.style.width = (p * 100).toFixed(1) + '%';
  }

  toast(text, kind = '', dur = 3.4) {
    try {
      const d = document.createElement('div');
      d.className = 'toast' + (kind ? ' ' + kind : '');
      d.textContent = text;
      d.style.animationDuration = dur + 's';
      this.els.toasts.appendChild(d);
      while (this.els.toasts.children.length > 3) this.els.toasts.removeChild(this.els.toasts.firstChild);
      setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, dur * 1000 + 50);
    } catch (e) { /* 界面失败不影响世界 */ }
  }

  // 世界坐标处的 “×N” 弹窗
  popup(x, y, z, text) {
    try {
      const s = projectToScreen(this.app.camera, x, y, z, this._scr || (this._scr = {}));
      if (!s.visible) return;
      const d = document.createElement('div');
      d.className = 'pop';
      d.textContent = text;
      d.style.left = s.x.toFixed(1) + 'px';
      d.style.top = s.y.toFixed(1) + 'px';
      this.els.popups.appendChild(d);
      setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1400);
    } catch (e) { /* 忽略 */ }
  }

  hideBoot(ok, msg) {
    const b = document.getElementById('boot');
    if (!b) return;
    if (ok) b.classList.add('hide');
    else { b.classList.add('error'); b.textContent = msg; }
  }
}
