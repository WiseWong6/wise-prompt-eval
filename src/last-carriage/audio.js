/* 最后一节车厢 · 程序化夜声：风、车轮节奏、远处汽笛与若有若无的站钟 */
export class Soundscape {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.muted = false;
    this.built = false;
    this.prevTime = -1;
    this.lastClack = -1;
    this.cues = new Set();
    this.bellCues = new Set();
    this.whistleTimes = [5.0, 17.0, 29.0];
    this.bellTimes = [1.4, 25.65];
    this.tunnel = false;
  }

  async _make() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 12000;
    this.master.connect(this.muffle);
    this.muffle.connect(ctx.destination);

    // 噪声源
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    this.noiseBuffer = buffer;

    // 风
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 420;
    this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.045;
    wind.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    wind.start();

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windGain.gain);
    lfo.start();

    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.023;
    const lfo2Gain = ctx.createGain();
    lfo2Gain.gain.value = 160;
    lfo2.connect(lfo2Gain);
    lfo2Gain.connect(this.windFilter.frequency);
    lfo2.start();

    this.built = true;
  }

  async setEnabled(on) {
    this.enabled = on;
    if (!on) {
      if (this.ctx) this._ramp(0, 0.35);
      return;
    }
    await this._make();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (_) {
        /* ignore */
      }
    }
    this._ramp(this.muted ? 0 : 0.55, 0.6);
    return true;
  }

  _ramp(value, time) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(value, now + time);
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.ctx || !this.enabled) return;
    this._ramp(muted ? 0 : 0.55, 0.5);
  }

  _noiseBurst(when, duration, gainValue, frequency, q = 1) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(gainValue, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(filter);
    filter.connect(gain);
    if (pan) {
      pan.pan.value = Math.random() * 0.5 - 0.25;
      gain.connect(pan);
      pan.connect(this.master);
    } else {
      gain.connect(this.master);
    }
    src.start(when, Math.random());
    src.stop(when + duration + 0.05);
  }

  _clack() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    const level = this.tunnel ? 0.035 : 0.075;
    this._noiseBurst(t, 0.075, level, 340, 1.6);
    this._noiseBurst(t + 0.085, 0.065, level * 0.8, 460, 1.4);
  }

  _whistle() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.038, t + 0.35);
    gain.gain.linearRampToValueAtTime(0.028, t + 0.9);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    filter.connect(gain);
    gain.connect(this.master);
    const base = 235 + Math.random() * 8;
    for (const [freq, amp] of [
      [base, 1],
      [base * 1.5, 0.5],
      [base * 2.02, 0.22],
      [base * 2.5, 0.1],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = amp;
      const vib = ctx.createOscillator();
      vib.frequency.value = 4.6;
      const vibGain = ctx.createGain();
      vibGain.gain.value = 1.2;
      vib.connect(vibGain);
      vibGain.connect(osc.detune);
      osc.connect(g);
      g.connect(filter);
      osc.start(t);
      vib.start(t);
      osc.stop(t + 2.0);
      vib.stop(t + 2.0);
    }
  }

  _bell() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = 392;
    for (const [mult, amp, dur] of [
      [1, 0.05, 3.2],
      [2.02, 0.022, 2.4],
      [3.01, 0.012, 1.7],
      [4.16, 0.006, 1.1],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * mult;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.1);
    }
  }

  update(dt, storyTime, opts = {}) {
    if (!this.ctx || !this.enabled) return;
    const { train, track } = opts;
    const ctx = this.ctx;

    // 时间循环时重置提示
    if (storyTime < this.prevTime - 1) {
      this.cues.clear();
      this.bellCues.clear();
      this.lastClack = -1;
    }
    for (const w of this.whistleTimes) {
      const key = `w${w}`;
      if (this.prevTime < w && storyTime >= w && !this.cues.has(key)) {
        this.cues.add(key);
        this._whistle();
      }
    }
    for (const b of this.bellTimes) {
      const key = `b${b}`;
      if (this.prevTime < b && storyTime >= b && !this.bellCues.has(key)) {
        this.bellCues.add(key);
        this._bell();
      }
    }

    // 车轮节奏
    if (train) {
      const dist = train.v * storyTime;
      const idx = Math.floor(dist / 1.1);
      if (idx !== this.lastClack && this.lastClack >= 0 && storyTime > 0.4) {
        this._clack();
      }
      this.lastClack = idx;
      const headS = train.getHeadS(storyTime);
      const inTunnel = track.isInsideTunnel(headS - 0.72, 0.25);
      if (inTunnel !== this.tunnel) {
        this.tunnel = inTunnel;
        const now = ctx.currentTime;
        this.muffle.frequency.cancelScheduledValues(now);
        this.muffle.frequency.setTargetAtTime(inTunnel ? 700 : 12000, now, 0.5);
        this.windGain.gain.setTargetAtTime(inTunnel ? 0.02 : 0.045, now, 0.6);
      }
    }
    this.prevTime = storyTime;
  }
}
