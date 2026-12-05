import { createScene } from './scene.js';
import { createPaperAudio } from './audio.js';

const initial = 0.32;
const clamp = (value) => Math.max(0, Math.min(1, value));
const byId = (id) => document.getElementById(id);
const canvas = byId('city');
const range = byId('fold');
const handle = byId('physical-target');
const preview = byId('preview');
const audio = createPaperAudio();
if (window.self !== window.top) document.body.classList.add('in-collection');

function start() {
  const scene = createScene(canvas);
  let p = initial,
    playing = false,
    animateId = 0,
    plan = [],
    index = 0,
    stageStart = 0;
  let dragging = null,
    orbit = null,
    pendingSound = false;
  function update(value) {
    const prev = p;
    p = clamp(value);
    if (Math.abs(prev - p) > 1e-8) audio.move(prev, p, performance.now());
    const percent = Math.round(p * 100);
    range.value = String(p);
    range.setAttribute('aria-valuetext', '展开 ' + percent + '%');
    byId('percent').textContent = String(percent);
    document.documentElement.style.setProperty('--progress', p * 100 + '%');
    byId('scene-state').lastElementChild.textContent =
      p === 0 ? '已收拢' : p === 1 ? '已全开 · 拖动画面环绕' : '部分展开';
    canvas.classList.toggle('orbit', p === 1 && !dragging);
    scene.update(p);
  }
  function setPlaying(value) {
    playing = value;
    preview.setAttribute('aria-pressed', String(value));
    preview.querySelector('use').setAttribute('href', value ? '#i-pause' : '#i-play');
    preview.lastElementChild.textContent = value ? '暂停预览' : '自动预览';
    if (!value) {
      cancelAnimationFrame(animateId);
      audio.stop();
    }
  }
  function tick(now) {
    if (!playing) return;
    const stage = plan[index];
    if (!stageStart) stageStart = now;
    const t = clamp((now - stageStart) / stage.duration);
    // Minimum-jerk easing applies only to the automatic demonstration.
    const ease = t * t * t * (10 + t * (-15 + 6 * t));
    if (stage.from !== stage.to)
      update(t === 1 ? stage.to : stage.from + (stage.to - stage.from) * ease);
    if (t >= 1) {
      audio.stop();
      index++;
      stageStart = 0;
      if (index === plan.length) {
        setPlaying(false);
        return;
      }
    }
    animateId = requestAnimationFrame(tick);
  }
  preview.addEventListener('click', () => {
    if (dragging || orbit) return;
    if (playing) {
      setPlaying(false);
      return;
    }
    plan = [];
    index = 0;
    stageStart = 0;
    const go = (from, to) =>
      plan.push({ from, to, duration: Math.max(750, 5200 * Math.abs(from - to)) });
    const rest = (at) => plan.push({ from: at, to: at, duration: 950 });
    if (p < 1) {
      go(p, 1);
      rest(1);
    }
    go(1, 0);
    rest(0);
    go(0, 1);
    setPlaying(true);
    animateId = requestAnimationFrame(tick);
  });
  function releaseDrag() {
    if (!dragging) return;
    const id = dragging.id,
      element = dragging.element;
    dragging = null;
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    handle.classList.remove('dragging');
    canvas.classList.toggle('orbit', p === 1);
    audio.stop();
  }
  function attachDrag(element, physical) {
    element.addEventListener('pointerdown', (event) => {
      if (dragging || orbit || !event.isPrimary || event.button !== 0) return;
      setPlaying(false);
      const a = physical ? scene.pointAt(0) : null,
        b = physical ? scene.pointAt(1) : null;
      const rect = range.parentElement.getBoundingClientRect();
      const x = physical ? b.x - a.x : rect.width,
        y = physical ? b.y - a.y : 0;
      // Grabbing anywhere on the punched tab preserves the original finger offset.
      // On the auxiliary ruler a press away from its handle seeks to that point.
      if (!physical) {
        element.focus({ preventScroll: true });
        if (Math.abs(event.clientX - (rect.left + p * rect.width)) > 22)
          update((event.clientX - rect.left) / rect.width);
      }
      dragging = { element, id: event.pointerId, px: event.clientX, py: event.clientY, p, x, y };
      element.setPointerCapture(event.pointerId);
      handle.classList.add('dragging');
      canvas.classList.remove('orbit');
      event.preventDefault();
    });
    function follow(event) {
      if (!dragging || dragging.id !== event.pointerId || dragging.element !== element) return;
      const d = dragging;
      update(
        d.p +
          ((event.clientX - d.px) * d.x + (event.clientY - d.py) * d.y) / (d.x * d.x + d.y * d.y),
      );
    }
    element.addEventListener('pointermove', follow);
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      element.addEventListener(name, (event) => {
        if (dragging?.id !== event.pointerId || dragging.element !== element) return;
        if (name === 'pointerup') follow(event);
        releaseDrag();
      });
  }
  attachDrag(handle, true);
  attachDrag(range, false);
  range.addEventListener('input', () => {
    if (!dragging) {
      setPlaying(false);
      update(Number(range.value));
    }
  });
  range.addEventListener('keydown', (event) => {
    const delta = event.shiftKey ? 0.1 : 0.01;
    const moves = {
      ArrowLeft: p - delta,
      ArrowDown: p - delta,
      ArrowRight: p + delta,
      ArrowUp: p + delta,
      Home: 0,
      End: 1,
      PageUp: p + 0.1,
      PageDown: p - 0.1,
    };
    if (!(event.key in moves) || dragging) return;
    event.preventDefault();
    setPlaying(false);
    update(moves[event.key]);
  });
  range.addEventListener('keyup', () => audio.stop());
  function endOrbit() {
    if (!orbit) return;
    const id = orbit.id;
    orbit = null;
    canvas.classList.remove('dragging');
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (p !== 1 || dragging || orbit || event.button !== 0 || !event.isPrimary) return;
    setPlaying(false);
    orbit = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('dragging');
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (orbit?.id !== event.pointerId) return;
    scene.orbit(event.clientX - orbit.x, event.clientY - orbit.y);
    orbit.x = event.clientX;
    orbit.y = event.clientY;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(name, (event) => {
      if (orbit?.id === event.pointerId) endOrbit();
    });
  byId('reset').addEventListener('click', () => {
    releaseDrag();
    endOrbit();
    setPlaying(false);
    scene.resetView();
    update(initial);
    audio.stop();
  });
  byId('sound').addEventListener('click', async () => {
    if (pendingSound) return;
    pendingSound = true;
    try {
      byId('sound').setAttribute('aria-pressed', String(await audio.toggle()));
    } finally {
      pendingSound = false;
    }
  });
  function suspend() {
    releaseDrag();
    endOrbit();
    setPlaying(false);
  }
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
  });
  update(initial);
  document.body.dataset.ready = 'true';
}

try {
  start();
} catch (error) {
  console.error(error);
  const message = byId('error');
  message.hidden = false;
  message.textContent = '纸城需要 WebGL 2 图形加速。请在浏览器中启用图形加速，然后重新打开。';
  for (const id of ['fold', 'reset', 'sound', 'preview']) byId(id).disabled = true;
}
