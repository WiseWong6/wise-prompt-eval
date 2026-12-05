// 声音：全部由 WebAudio 实时合成。首次手势才创建 AudioContext；主增益 → 压缩器，避免连续动作削波。
// 每个调用都包在 try/catch 里，音频失败不影响世界。
const LOOP_BASE = { sea: 0.42, rumble: 0.7, sub: 0.5, hiss: 0.2, rain: 0.32, lava: 0.45 };

export class Sound {
  constructor() {
    this.ok = false;
    this.failed = false;
    this.muted = false;
    this.volume = 0.7;
    this.voices = 0;
    this.last = {};
    this.loopLevel = { sea: 0, rumble: 0, sub: 0, hiss: 0, rain: 0, lava: 0, crackle: 0 };
    this.crackleT = 0;
    this.gullT = 6 + Math.random() * 8;
  }

  init() {
    if (this.ok || this.failed) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.failed = true; return; }
      const ctx = this.ctx = new AC();
      const master = this.master = ctx.createGain();
      master.gain.value = 0;
      const comp = this.comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 16; comp.ratio.value = 7; comp.attack.value = 0.003; comp.release.value = 0.22;
      master.connect(comp); comp.connect(ctx.destination);
      // 噪声缓冲：白噪 + 布朗噪
      const sr = ctx.sampleRate, len = sr * 2;
      const white = ctx.createBuffer(1, len, sr), wd = white.getChannelData(0);
      const brown = ctx.createBuffer(1, len, sr), bd = brown.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        wd[i] = w;
        b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
        bd[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
      }
      this.white = white; this.brown = brown;
      this.loops = {};
      // 海：低通白噪 + 缓慢起伏的拍岸声
      this.loops.sea = this._loop('white', 'lowpass', 520, 0.6);
      const wash = this._loop('white', 'bandpass', 950, 0.7);
      wash.gain.gain.value = 0.5;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 0.11; lg.gain.value = 0.45;
      lfo.connect(lg); lg.connect(wash.gain.gain);
      lfo.start();
      this.loops.sea.extra = wash;
      // 轰鸣 + 超低音
      this.loops.rumble = this._loop('brown', 'lowpass', 95, 1.2);
      const sub = ctx.createOscillator(), sg = ctx.createGain();
      sub.type = 'sine'; sub.frequency.value = 33; sg.gain.value = 0;
      sub.connect(sg); sg.connect(master); sub.start();
      this.loops.sub = { gain: sg };
      // 蒸汽嘶嘶、雨、熔岩
      this.loops.hiss = this._loop('white', 'highpass', 3600, 0.7);
      this.loops.rain = this._loop('white', 'bandpass', 2400, 0.45);
      this.loops.lava = this._loop('brown', 'bandpass', 320, 1.4);
      this.ok = true;
      this.applyVolume();
    } catch (e) {
      this.failed = true; this.ok = false;
    }
  }

  resume() {
    try { if (this.ok && this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) { /* 忽略 */ }
  }
  setVolume(v) { this.volume = v; this.applyVolume(); }
  setMuted(m) { this.muted = m; this.applyVolume(); }
  applyVolume() {
    if (!this.ok) return;
    try { this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05); } catch (e) { /* 忽略 */ }
  }

  _loop(buf, type, freq, q) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf === 'brown' ? this.brown : this.white;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(0, Math.random() * 1.5);
    return { src, gain: g, filter: f };
  }

  setLoop(name, v) {
    if (!this.ok) return;
    if (this.loopLevel[name] === v) return;
    this.loopLevel[name] = v;
    try {
      const l = this.loops[name];
      if (!l) return;
      const base = LOOP_BASE[name] ?? 0.3;
      l.gain.gain.setTargetAtTime(Math.max(0, Math.min(1.6, v)) * base, this.ctx.currentTime, 0.09);
    } catch (e) { /* 忽略 */ }
  }

  // 限流：同类音效的最小间隔，以及总声部数上限
  _gate(key, interval, maxVoices = 26) {
    if (!this.ok || this.voices > maxVoices) return false;
    const now = this.ctx.currentTime;
    if (this.last[key] !== undefined && now - this.last[key] < interval) return false;
    this.last[key] = now;
    return true;
  }

  _osc(type, f0, f1, dur, peak, a = 0.006, t0) {
    const ctx = this.ctx;
    t0 = t0 ?? ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(this.master);
    this.voices++;
    o.onended = () => { this.voices--; try { g.disconnect(); } catch (e) { /* 忽略 */ } };
    o.start(t0); o.stop(t0 + dur + 0.03);
    return { o, g };
  }

  _noise(kind, type, f0, f1, q, dur, peak, a = 0.005, t0) {
    const ctx = this.ctx;
    t0 = t0 ?? ctx.currentTime;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = kind === 'brown' ? this.brown : this.white;
    s.loop = true;
    s.playbackRate.value = 0.9 + Math.random() * 0.2;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(30, f0), t0);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    this.voices++;
    s.onended = () => { this.voices--; try { g.disconnect(); } catch (e) { /* 忽略 */ } };
    s.start(t0, Math.random() * 1.6);
    s.stop(t0 + dur + 0.03);
  }

  // ── 水 ────────────────────────────────────────────────────────────────
  wake() { if (!this._gate('wake', 0.09)) return; try { this._noise('white', 'bandpass', 1000, 520, 1.1, 0.2, 0.07 + Math.random() * 0.03, 0.03); } catch (e) { /* 忽略 */ } }
  splash(size = 1) {
    if (!this._gate('splash', 0.05)) return;
    try {
      const s = Math.min(3, size);
      this._noise('white', 'lowpass', 1500 + s * 500, 500, 0.8, 0.22 + s * 0.1, 0.1 + s * 0.06, 0.008);
      this._osc('sine', 300 + Math.random() * 200, 110, 0.1, 0.05 + s * 0.02);
    } catch (e) { /* 忽略 */ }
  }
  plop(size = 1) {
    if (!this._gate('plop', 0.05)) return;
    try {
      const s = Math.min(3, size);
      this._osc('sine', 420 + Math.random() * 120, 95, 0.14 + s * 0.04, 0.14 + s * 0.06);
      this._noise('white', 'lowpass', 1200, 300, 0.7, 0.16, 0.06 + s * 0.03, 0.004);
    } catch (e) { /* 忽略 */ }
  }
  skim(n) {
    if (!this._gate('skim', 0.04)) return;
    try {
      const f = 620 * Math.pow(1.13, n - 1);
      this._osc('triangle', f, f * 1.25, 0.1, 0.16);
      this._noise('white', 'bandpass', 2600 + n * 220, 0, 1.4, 0.07, 0.07, 0.003);
    } catch (e) { /* 忽略 */ }
  }
  pick() { if (!this._gate('pick', 0.05)) return; try { this._osc('square', 1500, 1100, 0.035, 0.035); } catch (e) { /* 忽略 */ } }
  clink(a = 1) {
    if (!this._gate('clink', 0.06)) return;
    try {
      this._osc('sine', 2150, 2100, 0.16, 0.07 * a);
      this._osc('sine', 3220, 3180, 0.11, 0.035 * a);
    } catch (e) { /* 忽略 */ }
  }
  thud(size = 1) {
    if (!this._gate('thud', 0.08)) return;
    try {
      const s = Math.min(2, size);
      this._osc('sine', 95 + Math.random() * 20, 38, 0.32 + s * 0.1, 0.3 + s * 0.2);
      this._noise('brown', 'lowpass', 240, 90, 0.8, 0.25 + s * 0.1, 0.3 * s, 0.004);
    } catch (e) { /* 忽略 */ }
  }
  boom(mag = 0.5) {
    if (!this._gate('boom', 0.3)) return;
    try {
      this._noise('white', 'highpass', 1800, 0, 0.7, 0.07, 0.35, 0.002);                      // 破裂声
      this._noise('brown', 'lowpass', 150 + mag * 120, 60, 1.0, 1.7 + mag * 0.8, 0.9, 0.01);   // 轰
      this._osc('sine', 44, 27, 1.3 + mag * 0.6, 0.6);                                          // 超低音
      const ctx = this.ctx, t0 = ctx.currentTime + 0.5;
      for (let i = 0; i < 5; i++) this._noise('brown', 'lowpass', 300, 80, 1.2, 0.3, 0.18, 0.01, t0 + i * 0.22 + Math.random() * 0.1);
    } catch (e) { /* 忽略 */ }
  }
  hissBurst() {
    if (!this._gate('hiss', 0.25)) return;
    try {
      this._noise('white', 'highpass', 2800, 5200, 0.8, 1.3, 0.2, 0.03);     // 大团蒸汽
      this._noise('white', 'lowpass', 1400, 300, 0.7, 0.4, 0.14, 0.01);
    } catch (e) { /* 忽略 */ }
  }
  puff() { if (!this._gate('puff', 0.2)) return; try { this._noise('brown', 'lowpass', 600, 120, 0.8, 0.35, 0.3, 0.01); } catch (e) { /* 忽略 */ } }

  // ── 工具 / 村庄 / 其它 ─────────────────────────────────────────────────
  dig() { if (!this._gate('dig', 0.06)) return; try { this._noise('white', 'bandpass', 520 + Math.random() * 500, 0, 0.9, 0.13, 0.2, 0.004); this._osc('triangle', 150 + Math.random() * 60, 90, 0.08, 0.08); } catch (e) { /* 忽略 */ } }
  pluck(p = 1) { if (!this._gate('pluck', 0.08)) return; try { this._osc('triangle', 260 * p, 540 * p, 0.2, 0.1); this._noise('white', 'bandpass', 900 * p, 1800 * p, 1.2, 0.12, 0.05, 0.01); } catch (e) { /* 忽略 */ } }
  whoosh(v = 1) { if (!this._gate('whoosh', 0.12)) return; try { this._noise('white', 'bandpass', 320, 1500, 0.9, 0.5 + v * 0.3, 0.16 * v, 0.04); } catch (e) { /* 忽略 */ } }
  knock() { if (!this._gate('knock', 0.05)) return; try { this._osc('triangle', 190, 120, 0.07, 0.16); this._noise('brown', 'lowpass', 700, 0, 0.8, 0.05, 0.12, 0.002); } catch (e) { /* 忽略 */ } }
  bell() { if (!this._gate('bell', 0.3)) return; try { this._osc('sine', 880, 878, 1.1, 0.14); this._osc('sine', 1318, 1315, 0.7, 0.06); this._osc('sine', 1760, 1756, 0.4, 0.03); } catch (e) { /* 忽略 */ } }
  saved() { if (!this._gate('saved', 0.4)) return; try { const t = this.ctx.currentTime; this._osc('sine', 660, 660, 0.18, 0.1, 0.01, t); this._osc('sine', 880, 880, 0.3, 0.1, 0.01, t + 0.12); } catch (e) { /* 忽略 */ } }
  chirp() { if (!this._gate('chirp', 0.1)) return; try { const t = this.ctx.currentTime; this._osc('sine', 900 + Math.random() * 300, 1500, 0.07, 0.05, 0.005, t); this._osc('sine', 1200, 1700, 0.06, 0.04, 0.005, t + 0.09); } catch (e) { /* 忽略 */ } }
  cheer() {
    if (!this._gate('cheer', 1.2)) return;
    try {
      const t = this.ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        const t0 = t + i * 0.07 + Math.random() * 0.05, f = 300 + Math.random() * 220;
        const { o, g } = this._osc('sawtooth', f, f * 1.5, 0.26, 0.035, 0.02, t0);
        const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 2.2;
        const vib = this.ctx.createOscillator(), vg = this.ctx.createGain();
        vib.frequency.value = 7 + Math.random() * 3; vg.gain.value = f * 0.05;
        vib.connect(vg); vg.connect(o.frequency); vib.start(t0); vib.stop(t0 + 0.3);
        g.disconnect(); g.connect(bp); bp.connect(this.master);
      }
      this._osc('sine', 1046, 1046, 0.2, 0.05, 0.01, t + 0.5);
    } catch (e) { /* 忽略 */ }
  }
  arpeggio() {
    if (!this._gate('arp', 0.8)) return;
    try {
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
      const t = this.ctx.currentTime;
      notes.forEach((f, i) => { this._osc('triangle', f, f, 0.5, 0.11, 0.01, t + i * 0.09); this._osc('sine', f * 2, f * 2, 0.3, 0.03, 0.01, t + i * 0.09); });
      this._osc('sine', 130.8, 130.8, 1.4, 0.18, 0.02, t);
    } catch (e) { /* 忽略 */ }
  }
  bestSkim() { if (!this._gate('best', 0.6)) return; try { const t = this.ctx.currentTime; [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => this._osc('triangle', f, f, 0.3, 0.09, 0.01, t + i * 0.07)); } catch (e) { /* 忽略 */ } }
  dragonChirp() { if (!this._gate('dchirp', 0.4)) return; try { const t = this.ctx.currentTime; this._osc('sine', 720, 1500, 0.12, 0.1, 0.01, t); this._osc('sine', 900, 1900, 0.14, 0.09, 0.01, t + 0.15); this._osc('triangle', 1400, 2300, 0.1, 0.04, 0.01, t + 0.15); } catch (e) { /* 忽略 */ } }
  dragonFire() { if (!this._gate('dfire', 0.5)) return; try { this._noise('white', 'lowpass', 2600, 500, 0.8, 0.55, 0.28, 0.02); this._noise('brown', 'lowpass', 400, 120, 0.9, 0.5, 0.22, 0.02); } catch (e) { /* 忽略 */ } }
  dragonPuff() { if (!this._gate('dpuff', 0.3)) return; try { this._noise('white', 'lowpass', 900, 300, 0.7, 0.22, 0.1, 0.03); } catch (e) { /* 忽略 */ } }
  snore() { if (!this._gate('snore', 1.5)) return; try { this._noise('brown', 'lowpass', 420, 160, 0.8, 0.6, 0.07, 0.18); this._osc('sine', 118, 96, 0.5, 0.035, 0.12); } catch (e) { /* 忽略 */ } }
  gull() { if (!this._gate('gull', 3)) return; try { const t = this.ctx.currentTime; for (let i = 0; i < 2; i++) { const { g } = this._osc('sawtooth', 1500, 900, 0.26, 0.022, 0.02, t + i * 0.3); const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 3; g.disconnect(); g.connect(bp); bp.connect(this.master); } } catch (e) { /* 忽略 */ } }

  // 每帧：燃烧噼啪声与偶发海鸥
  update(dt, gullsOn) {
    if (!this.ok) return;
    try {
      const cr = this.loopLevel.crackle;
      if (cr > 0) {
        this.crackleT -= dt;
        if (this.crackleT <= 0) {
          this.crackleT = 0.05 + Math.random() * 0.22 / Math.min(1, cr);
          if (this.voices < 24) this._noise('white', Math.random() < 0.6 ? 'bandpass' : 'highpass', 1400 + Math.random() * 3200, 0, 1.5, 0.03 + Math.random() * 0.04, 0.05 + Math.random() * 0.07 * cr, 0.002);
        }
      }
      if (gullsOn) {
        this.gullT -= dt;
        if (this.gullT <= 0) { this.gullT = 9 + Math.random() * 14; this.gull(); }
      }
    } catch (e) { /* 忽略 */ }
  }
}
