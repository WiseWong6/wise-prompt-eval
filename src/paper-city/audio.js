// A dry, fibrous rubbing sound and a short, damped paperboard knock.
// Both buffers are made on the first sound-button gesture.
function makePaperSounds(context) {
  const rate = context.sampleRate;
  const rub = context.createBuffer(1, Math.round(rate * 3.7), rate);
  const fibers = rub.getChannelData(0);
  let pressure = 0.6;
  let target = pressure;
  let nextPatch = 0;
  let lastSample = 0;
  for (let i = 0; i < fibers.length; i++) {
    if (i >= nextPatch) {
      target = 0.18 + Math.random() * 0.82;
      nextPatch = i + rate * (0.003 + Math.random() * 0.045);
    }
    pressure += (target - pressure) * (900 / rate);
    const sample = Math.random() * 2 - 1;
    const edge = Math.min(1, i / (rate * 0.002), (fibers.length - 1 - i) / (rate * 0.002));
    fibers[i] = (sample * 0.78 + lastSample * 0.22) * pressure * edge;
    lastSample = sample;
  }

  const knock = context.createBuffer(1, Math.ceil(rate * 0.105), rate);
  const samples = knock.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const body = Math.sin(2 * Math.PI * (202 * t + 0.78 * (1 - Math.exp(-63 * t))));
    const overtone = Math.sin(2 * Math.PI * 426 * t);
    const grit = (Math.random() * 2 - 1) * 0.22 * Math.exp(-180 * t);
    const attack = Math.min(1, t / 0.0025);
    samples[i] =
      attack * (body * 0.54 * Math.exp(-57 * t) + overtone * 0.16 * Math.exp(-86 * t) + grit);
  }
  return { rub, knock };
}

function hold(parameter, time) {
  if (parameter.cancelAndHoldAtTime) {
    parameter.cancelAndHoldAtTime(time);
  } else {
    const value = parameter.value;
    parameter.cancelScheduledValues(time);
    parameter.setValueAtTime(value, time);
  }
}

export function createPaperAudio() {
  let context, sounds, output;
  let enabled = false;
  let revision = 0;
  let rubVoice = null;
  let previousMoveTime = null;
  let lastKnock = -Infinity;
  const knocks = new Set();
  const seats = [
    { at: 0.005, direction: -1, pitch: 0.83, armed: true },
    { at: 0.76, direction: 1, pitch: 1.17, armed: true },
    { at: 0.995, direction: 1, pitch: 0.99, armed: true },
  ];

  function startRub(now) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    source.buffer = sounds.rub;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = 0.75;
    level.gain.value = 0;
    source.connect(filter).connect(level).connect(output);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      level.disconnect();
    };
    source.start(now, Math.random() * sounds.rub.duration);
    return { source, filter, level, endsAt: now };
  }

  function tap(now, pitch, intensity) {
    const source = context.createBufferSource();
    const level = context.createGain();
    source.buffer = sounds.knock;
    source.playbackRate.value = pitch * (0.96 + Math.random() * 0.08);
    level.gain.value = 0.064 + 0.033 * intensity;
    source.connect(level).connect(output);
    knocks.add(source);
    source.onended = () => {
      source.disconnect();
      level.disconnect();
      knocks.delete(source);
    };
    source.start(now);
    lastKnock = now;
  }

  function move(previousP, nextP, milliseconds) {
    const delta = nextP - previousP;
    if (!enabled || context?.state !== 'running' || !delta) return;
    const now = context.currentTime;
    const dt =
      previousMoveTime === null
        ? 1 / 60
        : Math.max(1 / 240, (milliseconds - previousMoveTime) / 1000);
    previousMoveTime = milliseconds;
    const speed = Math.abs(delta) / dt;
    const intensity = Math.sqrt(Math.min(1, speed / 1.75));
    if (!rubVoice || rubVoice.endsAt <= now) rubVoice = startRub(now);
    const { source, filter, level } = rubVoice;
    source.playbackRate.setTargetAtTime(0.72 + 0.69 * intensity, now, 0.023);
    filter.frequency.setTargetAtTime(800 + 2000 * intensity, now, 0.024);
    hold(level.gain, now);
    level.gain.setTargetAtTime(0.19 * intensity, now, 0.013);
    // Decay even while the pointer is held motionless and no further event arrives.
    level.gain.setTargetAtTime(0, now + 0.045, 0.019);
    rubVoice.endsAt = now + 0.17;
    source.stop(rubVoice.endsAt);

    let reached;
    for (const seat of seats) {
      const before = (previousP - seat.at) * seat.direction;
      const after = (nextP - seat.at) * seat.direction;
      if (Math.min(before, after) <= -0.075) seat.armed = true;
      if (before < 0 && after >= 0 && seat.armed) {
        reached = seat;
        seat.armed = false;
      }
    }
    if (reached && now - lastKnock > 0.42) tap(now, reached.pitch, intensity);
  }

  function stop() {
    previousMoveTime = null;
    if (!rubVoice || rubVoice.endsAt <= context.currentTime) return;
    const now = context.currentTime;
    hold(rubVoice.level.gain, now);
    rubVoice.level.gain.setTargetAtTime(0, now, 0.009);
    rubVoice.endsAt = now + 0.06;
    rubVoice.source.stop(rubVoice.endsAt);
  }

  async function toggle() {
    const request = ++revision;
    enabled = !enabled;
    if (!enabled) {
      previousMoveTime = null;
      if (output) output.gain.value = 0;
      if (rubVoice && rubVoice.endsAt > context.currentTime) rubVoice.source.stop();
      rubVoice = null;
      for (const source of knocks) source.stop();
      return false;
    }
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        context = new Audio();
        sounds = makePaperSounds(context);
        output = context.createGain();
        output.gain.value = 0;
        output.connect(context.destination);
      }
      if (context.state !== 'running') await context.resume();
      if (request !== revision) return enabled && context.state === 'running';
      if (context.state !== 'running') {
        enabled = false;
        return false;
      }
      output.gain.value = 1;
      return true;
    } catch {
      if (request === revision) enabled = false;
      return enabled;
    }
  }

  return { toggle, move, stop };
}
