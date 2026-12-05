// The sound of the place, synthesised: air moving through cypress, water against
// a hull, crickets off the banks, now and then an owl. Nothing is loaded; it all
// starts from the first click on the sound icon and stays very quiet.
const rand = (a, b) => a + Math.random() * (b - a);

function noiseBuffer(ctx, seconds = 6) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b = 0;
    for (let i = 0; i < len; i++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = b * 3.5;
    }
  }
  return buf;
}

/** Build the whole bed on any AudioContext (live or offline, for testing). */
export function buildAmbience(ctx, destination, from = 0) {
  const master = ctx.createGain();
  master.gain.value = 0.0001;
  master.connect(destination);
  const noise = noiseBuffer(ctx);
  const loop = (rate) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(from, Math.random() * 5);
    return s;
  };
  // A parameter's resting value is set once; LFOs only add to it. (Letting an LFO
  // helper "re-base" a parameter drove a filter's cut-off negative, and a biquad
  // with a negative frequency is unstable: it went NaN, and the wind fell silent.)
  const lfo = (param, amount, hz) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = hz;
    g.gain.value = amount;
    o.connect(g).connect(param);
    o.start(from);
  };
  const filter = (type, hz, q) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  };

  // air: a low brown-noise bed that rises and falls over long minutes
  const windLp = filter('lowpass', 230, 0.4), windGain = ctx.createGain();
  windGain.gain.value = 0.42;
  const wind = loop(0.7);
  wind.connect(windLp).connect(windGain).connect(master);
  lfo(windLp.frequency, 100, 0.043);
  lfo(windLp.frequency, 50, 0.11);
  lfo(windGain.gain, 0.18, 0.031);

  // water: a soft swell, and the thin lip of it against the hull
  const lapBp = filter('bandpass', 470, 0.9), lapGain = ctx.createGain();
  lapGain.gain.value = 0.6;
  const lap = loop(1);
  lap.connect(lapBp).connect(lapGain).connect(master);
  lfo(lapGain.gain, 0.3, 0.19);
  lfo(lapGain.gain, 0.18, 0.077);
  lfo(lapBp.frequency, 160, 0.13);
  const hullBp = filter('bandpass', 1500, 2.2), hullGain = ctx.createGain();
  hullGain.gain.value = 0.1;
  const hull = loop(1.3);
  hull.connect(hullBp).connect(hullGain).connect(master);
  lfo(hullGain.gain, 0.08, 0.27);

  // a little distance for the one-off sounds
  const echo = ctx.createDelay(1), echoFb = ctx.createGain(), echoLp = filter('lowpass', 1300, 0.5), echoOut = ctx.createGain();
  echo.delayTime.value = 0.31;
  echoFb.gain.value = 0.4;
  echoOut.gain.value = 0.5;
  echo.connect(echoLp).connect(echoFb).connect(echo);
  echo.connect(echoOut).connect(master);

  // crickets, each in its own place
  const crickets = [];
  for (let i = 0; i < 5; i++) {
    const tone = ctx.createOscillator(), pulse = ctx.createOscillator(), depth = ctx.createGain(), amp = ctx.createGain();
    tone.frequency.value = rand(4100, 4900);
    pulse.frequency.value = rand(22, 34);
    depth.gain.value = 0.5;
    amp.gain.value = 0.5;
    pulse.connect(depth).connect(amp.gain);
    const gate = ctx.createGain(), pan = ctx.createStereoPanner(), vol = ctx.createGain();
    gate.gain.value = 0;
    pan.pan.value = rand(-0.85, 0.85);
    vol.gain.value = rand(0.005, 0.011);
    tone.connect(amp).connect(gate).connect(vol).connect(pan).connect(master);
    tone.start(from);
    pulse.start(from);
    crickets.push({ gate, next: from + rand(0, 2), period: rand(0.9, 1.9), chirp: rand(0.35, 0.8) });
  }

  const voice = (t, f0, f1, dur, level, pan, cutoff) => {
    const o = ctx.createOscillator(), lp = filter('lowpass', cutoff, 0.7), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.05);
    g.gain.setValueAtTime(level, t + Math.max(0.06, dur - 0.09));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    o.connect(lp).connect(g).connect(p);
    p.connect(master);
    p.connect(echo);
    o.start(t);
    o.stop(t + dur + 0.1);
  };
  const creak = (t, pan) => {
    const s = ctx.createBufferSource(), bp = filter('bandpass', rand(180, 260), 9), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = noise;
    bp.frequency.setValueAtTime(200, t);
    bp.frequency.linearRampToValueAtTime(290, t + 1.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    p.pan.value = pan;
    s.connect(bp).connect(g).connect(p).connect(master);
    s.start(t, Math.random() * 4, 1.6);
  };

  // a barred owl, far off: who cooks for you, who cooks for you all
  const owl = (t) => {
    const pan = rand(-0.7, 0.7), level = rand(0.03, 0.05);
    const notes = [[0, 520, 480, 0.16], [0.22, 520, 470, 0.16], [0.46, 470, 430, 0.2], [0.72, 470, 420, 0.2], [1.0, 440, 320, 0.6]];
    for (const [dt, f0, f1, dur] of notes) voice(t + dt, f0, f1, dur, level, pan, 900);
  };
  const drip = (t) => voice(t, rand(1500, 2400), rand(500, 800), 0.16, rand(0.02, 0.045), rand(-0.6, 0.6), 6000);

  const events = { owl: from + rand(16, 34), drip: from + rand(2, 5), creak: from + rand(9, 20) };

  /** Schedule everything that falls before `until` (seconds on the context clock). */
  const schedule = (until) => {
    while (events.owl < until) {
      owl(events.owl);
      events.owl += rand(48, 110);
    }
    while (events.drip < until) {
      drip(events.drip);
      events.drip += rand(3, 9);
    }
    while (events.creak < until) {
      creak(events.creak, rand(-0.4, 0.4));
      events.creak += rand(16, 38);
    }
    for (const c of crickets) {
      while (c.next < until) {
        c.gate.gain.setTargetAtTime(1, c.next, 0.015);
        c.gate.gain.setTargetAtTime(0, c.next + c.chirp, 0.03);
        c.next += c.period;
        c.chirp = rand(0.35, 0.8);
      }
    }
  };

  return {
    master,
    schedule,
    beds: { wind, lap, hull },
    fade(to, seconds) {
      // An exponential ramp up from silence is inaudible for most of its length, so it
      // starts from a floor that can already be heard.
      const now = from + ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.02), now);
      master.gain.exponentialRampToValueAtTime(Math.max(to, 0.0001), now + seconds);
    },
  };
}

export function createAmbience() {
  let ctx = null, bed = null, timer = null, on = false;
  return {
    get on() { return on; },
    /** For the curious and for checks: is it playing, and how loud. */
    debug: () => ({ on, state: ctx?.state ?? 'closed', gain: bed ? bed.master.gain.value : 0 }),
    toggle() {
      on = !on;
      if (on) {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          ctx = new AC();
          bed = buildAmbience(ctx, ctx.destination);
        }
        ctx.resume();
        bed.fade(0.6, 1.6);
        const keepAhead = () => bed.schedule(ctx.currentTime + 1.5);
        keepAhead();
        timer = setInterval(keepAhead, 400);
      } else {
        clearInterval(timer);
        bed?.fade(0, 1.2);
      }
      return on;
    },
  };
}
