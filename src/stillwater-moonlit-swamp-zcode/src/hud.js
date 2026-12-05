// The interface. Type, hairlines, one small compass. Nothing here looks like a game.
import { clamp, lerp } from './util.js';

const HINTS = [
  ['拖拽查看', '按住并拖动，环顾四周'],
  ['水面', '平面反射 · 月光在涟漪上碎开'],
  ['着色器', '每一寸水面都是实时计算'],
  ['照片', '按 P 进入摄影模式，回车拍照'],
  ['野生动物', '留意树梢、天空与水声'],
];
const CARDINALS = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
const FADE = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function createHud(actions) {
  const $ = (sel) => document.querySelector(sel);
  const hud = $('#hud');
  const els = {
    bearing: $('[data-hud="bearing"]'),
    compass: $('[data-hud="compass"]'),
    speed: $('[data-hud="speed"]'),
    mode: $('[data-hud="mode"]'),
    fps: $('[data-hud="fps"]'),
    photo: $('[data-action="photo"]'),
    photoLabel: $('[data-hud="photoLabel"]'),
    pause: $('[data-action="pause"]'),
    pauseLabel: $('[data-hud="pauseLabel"]'),
    sound: $('[data-action="sound"]'),
    discovery: $('[data-hud="discovery"]'),
    hintbar: $('.hintbar'),
    hintKey: $('[data-hud="hintKey"]'),
    hintText: $('[data-hud="hintText"]'),
    photoHud: $('#photoHud'),
    photoFocal: $('#photoFocal'),
    photoCount: $('#photoCount'),
    flash: $('#flash'),
  };
  const compass = els.compass.getContext('2d');
  const W = 448, H = 48;
  els.compass.width = W;
  els.compass.height = H;

  let shownBearing = -99;
  const drawCompass = (heading) => {
    if (Math.abs(heading - shownBearing) < 0.04) return;
    shownBearing = heading;
    compass.clearRect(0, 0, W, H);
    compass.fillStyle = compass.strokeStyle = 'rgba(236,235,227,1)';
    compass.lineWidth = 1;
    compass.font = '500 13px "Helvetica Neue", "Inter", "PingFang SC", sans-serif';
    compass.textAlign = 'center';
    const ppd = W / 80;
    const first = Math.ceil((heading - 42) / 5) * 5;
    for (let d = first; d <= heading + 42; d += 5) {
      const x = W / 2 + (d - heading) * ppd;
      const deg = ((d % 360) + 360) % 360;
      const major = deg % 45 === 0, mid = deg % 15 === 0;
      const alpha = 1 - FADE(22, 40, Math.abs(d - heading));
      compass.globalAlpha = alpha * (major ? 0.95 : mid ? 0.62 : 0.3);
      compass.beginPath();
      compass.moveTo(x, H);
      compass.lineTo(x, H - (major ? 18 : mid ? 12 : 7));
      compass.stroke();
      if (major) compass.fillText(CARDINALS[deg], x, 14);
    }
    compass.globalAlpha = 1;
    compass.beginPath();
    compass.moveTo(W / 2, H);
    compass.lineTo(W / 2 - 5, H - 8);
    compass.lineTo(W / 2 + 5, H - 8);
    compass.closePath();
    compass.fill();
  };

  const state = { paused: false, photo: false, sound: false, hint: 0, hintTimer: 0, speed: 15.9, speedTarget: 15.9, speedTimer: 0 };

  const api = {
    show() {
      hud.classList.remove('is-hidden');
    },
    setBearing(deg) {
      drawCompass(deg);
      els.bearing.textContent = String(Math.round(deg) % 360).padStart(3, '0');
    },
    setFps(fps) {
      els.fps.textContent = fps > 0 ? Math.round(fps) : '—';
    },
    setPaused(on) {
      state.paused = on;
      els.pauseLabel.textContent = on ? '继续' : '暂停';
      els.pause.classList.toggle('is-on', on);
      els.mode.textContent = on ? '停泊' : state.photo ? '摄影模式' : '引导漂流';
    },
    setPhoto(on) {
      state.photo = on;
      hud.classList.toggle('is-hidden', on);
      els.photoHud.classList.toggle('is-on', on);
      els.photo.classList.toggle('is-on', on);
      els.photoLabel.textContent = on ? '退出摄影' : '摄影模式';
      if (!state.paused) els.mode.textContent = on ? '摄影模式' : '引导漂流';
    },
    setFocal(mm) {
      els.photoFocal.textContent = Math.round(mm);
    },
    setPhotoCount(n) {
      els.photoCount.textContent = String(n).padStart(2, '0');
    },
    setSound(on) {
      state.sound = on;
      els.sound.classList.toggle('is-off', !on);
    },
    flash() {
      els.flash.classList.remove('is-on');
      void els.flash.offsetWidth;
      els.flash.classList.add('is-on');
    },
    /** "已发现：苍鹭湾", a few seconds after arriving, then gone. */
    discover(at = 3.2, forSeconds = 8) {
      setTimeout(() => els.discovery.classList.add('is-visible'), at * 1000);
      setTimeout(() => els.discovery.classList.remove('is-visible'), (at + forSeconds) * 1000);
    },
    tick(dt, time) {
      state.hintTimer += dt;
      if (state.hintTimer > 9) {
        state.hintTimer = 0;
        state.hint = (state.hint + 1) % HINTS.length;
        els.hintbar.classList.add('is-switching');
        setTimeout(() => {
          els.hintKey.textContent = HINTS[state.hint][0];
          els.hintText.textContent = HINTS[state.hint][1];
          els.hintbar.classList.remove('is-switching');
        }, 650);
      }
      // the log reads a touch under sixteen knots, breathing
      state.speedTimer -= dt;
      if (state.speedTimer <= 0) {
        state.speedTimer = 1.6 + Math.random() * 2.4;
        state.speedTarget = 15.9 + (Math.random() - 0.5) * 0.3;
      }
      state.speed = lerp(state.speed, state.paused ? 0 : state.speedTarget, 1 - Math.exp(-0.8 * dt));
      els.speed.textContent = state.paused ? '0.0' : state.speed.toFixed(1);
      void time;
    },
  };

  // buttons
  document.querySelectorAll('[data-action]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      actions[el.dataset.action]?.();
    });
  });
  els.sound.classList.add('is-off');

  return api;
}
