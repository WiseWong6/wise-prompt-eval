// 程序化音频：风、雨、海浪、雷声、船头拍浪声 —— 全部 WebAudio 合成，无外部资源
import { clamp } from './utils.js';

export function createAudio() {
  let ctx = null, master = null, muted = false;
  let windGain, rainGain, seaGain, windFilter;
  let noiseBuf = null;
  const stormRef = { value: 0.78 };

  function makeNoise(seconds = 2) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function loopNoise(filterType, freq, q, gain) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
    return { src, f, g };
  }

  function lfo(freq, depth, target, base) {
    const o = ctx.createOscillator();
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = depth;
    o.connect(g); g.connect(target);
    target.value = base;
    o.start();
    return o;
  }

  function init() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = makeNoise(2);

    // 风：带通噪声，频率与音量缓慢起伏
    const wind = loopNoise('bandpass', 420, 0.55, 0.16);
    windGain = wind.g; windFilter = wind.f;
    lfo(0.07, 190, wind.f.frequency, 420);
    lfo(0.11, 0.05, wind.g.gain, 0.16);
    // 雨：高频噪声
    const rain = loopNoise('highpass', 2600, 0.4, 0.07);
    rainGain = rain.g;
    // 海浪：低通噪声 + 更慢的涌浪起伏
    const sea = loopNoise('lowpass', 240, 0.6, 0.16);
    seaGain = sea.g;
    lfo(0.05, 0.06, sea.g.gain, 0.16);
    lfo(0.031, 90, sea.f.frequency, 240);
  }

  function setStorm(s) {
    stormRef.value = s;
    if (!ctx) return;
    const t = ctx.currentTime;
    windGain.gain.setTargetAtTime(0.07 + 0.2 * s, t, 0.8);
    rainGain.gain.setTargetAtTime(0.02 + 0.1 * s, t, 0.8);
    seaGain.gain.setTargetAtTime(0.09 + 0.17 * s, t, 0.8);
    windFilter.frequency.setTargetAtTime(340 + 260 * s, t, 0.8);
  }

  // 雷声：距离 → 延迟（声速 343 m/s），低通噪声长衰减 + 次低频隆隆
  function thunder(delayS, power = 1) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + Math.max(0.1, delayS);
    const dur = 4.5 + Math.random() * 3;
    const src = ctx.createBufferSource();
    src.buffer = makeNoise(dur + 0.5);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 130 + Math.random() * 130; f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(clamp(0.5 * power, 0.05, 0.7), t0 + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.2);
    // 隆隆次声
    const o = ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = 42 + Math.random() * 16;
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.22 * power, t0 + 0.12);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.8);
    o.connect(og); og.connect(master);
    o.start(t0); o.stop(t0 + dur);
  }

  // 船头拍浪
  function slam(power = 1) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 420 + Math.random() * 200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3 * power, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + 0.55);
  }

  function toggleMute() {
    muted = !muted;
    if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.15);
    return muted;
  }

  return { init, setStorm, thunder, slam, toggleMute, isMuted: () => muted, ready: () => !!ctx };
}