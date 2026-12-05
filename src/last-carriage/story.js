/* 最后一节车厢 · 36 秒三圈叙事：乘客消失、站台清空、最后的经过 */
import * as THREE from 'three';
import { clamp, damp, smoothstep } from './utils.js';

function findHiddenWindow(track, train, car, lapStart) {
  const step = 0.01;
  let start = null;
  for (let t = lapStart; t < lapStart + 12; t += step) {
    const center = train.headStart + train.v * t - car.offset;
    const hidden = track.isCarHidden(center, car.half);
    if (hidden && start === null) start = t;
    if (!hidden && start !== null) return { start, end: t };
  }
  return start !== null ? { start, end: lapStart + 12 } : null;
}

export function createStory({ track, train, station, village, pumpkins }) {
  const windowA = findHiddenWindow(track, train, train.cars[0], 0) || { start: 8.0, end: 8.6 };
  const windowWatcher = findHiddenWindow(track, train, train.cars[2], 12) || { start: 20.9, end: 21.6 };
  const windowResetA = findHiddenWindow(track, train, train.cars[0], 24) || { start: 31.9, end: 32.5 };
  const windowResetWatcher = findHiddenWindow(track, train, train.cars[2], 24) || { start: 33.0, end: 33.7 };

  const tPassengerGone = windowA.start + 0.16;
  const tWatcher = windowWatcher.start + 0.16;
  const tResetA = windowResetA.start + 0.16;
  const tResetWatcher = windowResetWatcher.start + 0.16;
  const tResetStation = 34.9;

  // 最后一节车厢离前景南瓜最近的那一刻：按实际轨道位置搜索，不写死
  const lastCar = train.cars[2];
  let tBeat = 25.7;
  {
    let bestD = Infinity;
    const px = -2.55;
    const pz = 5.02;
    for (let tt = 24; tt < 36; tt += 0.02) {
      const p = track.pointAt(train.getHeadS(tt) - lastCar.offset);
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < bestD) {
        bestD = d;
        tBeat = tt;
      }
    }
  }
  const tGhostStart = tBeat + 0.17;
  const tGhostFull = tBeat + 1.0;
  const tFadeStart = tGhostFull + 0.04;
  const tFadeEnd = Math.min(tResetWatcher - 0.6, tFadeStart + 4.3);

  const timings = {
    windowA,
    windowWatcher,
    windowResetA,
    windowResetWatcher,
    tPassengerGone,
    tWatcher,
    tResetA,
    tResetWatcher,
    tResetStation,
    tBeat,
    tGhostStart,
    tGhostFull,
    tFadeStart,
    tFadeEnd,
  };

  let litLevel = 0;
  let lastLights = 1;
  let ghost = 0;
  const warmTarget = new THREE.Color(0.95, 0.64, 0.36);
  const dark = new THREE.Color(0.03, 0.04, 0.05);

  function beatEnvelope(t) {
    // 第三圈最后一节经过前景南瓜的柔和包络
    const a = smoothstep(tBeat - 1.0, tBeat + 0.25, t);
    const b = 1 - smoothstep(tBeat + 1.5, tBeat + 2.8, t);
    return clamp(a * b, 0, 1);
  }

  function update(t, dt) {
    const gone = t >= tPassengerGone && t < tResetA;
    const watched = t >= tWatcher && t < tResetWatcher;
    const beat = beatEnvelope(t);

    train.setPassengerA(!gone);
    train.setWatcher(watched);
    train.setWatcherTurned(t >= tBeat && t < tResetWatcher);
    station.setFigureVisible(t < tWatcher || t >= tResetStation);

    // 远窗亮起（在第一次隧道后），重置时缓慢熄灭
    const litTarget = t >= tPassengerGone && t < tResetWatcher ? 1 : 0;
    litLevel = damp(litLevel, litTarget, litTarget ? 2.2 : 0.55, dt);
    if (village.storyWindow) {
      const m = village.storyWindow.mat;
      const c = dark.clone().lerp(warmTarget, litLevel);
      m.color.copy(c);
      if (village.storyWindow.glow) village.storyWindow.glow.material.opacity = 0.35 * litLevel;
      if (village.storyWindow.glow2) village.storyWindow.glow2.material.opacity = 0.12 * litLevel;
    }

    // 最后一节车厢的灯：最后一次经过之后缓慢熄灭，进隧道时重置
    let lightTarget = 1;
    if (t >= tFadeStart && t < tResetWatcher) {
      lightTarget = 0.1;
    }
    lastLights = damp(lastLights, lightTarget, t >= tFadeStart && t < tResetWatcher ? 0.45 : 5.0, dt);
    train.setLastLights(lastLights);

    // 苍白车窗里的幽灵倒影
    let ghostTarget = 0;
    if (t >= tGhostStart && t < tResetWatcher) {
      ghostTarget = 0.62 * smoothstep(tGhostStart, tGhostFull, t);
      ghostTarget *= 1 - smoothstep(tFadeEnd, tResetWatcher, t) * 0.45;
    }
    ghost = damp(ghost, ghostTarget, ghostTarget > ghost ? 1.8 : 0.7, dt);
    train.setGhostReflection(ghost);

    // 人物转身、站台灯略微变暗
    station.setFigureTurned(t >= tBeat && t < tResetWatcher);
    const resetVeil = smoothstep(33.6, 34.4, t) * (1 - smoothstep(35.3, 35.9, t));
    const vanishVeil = smoothstep(20.65, 20.95, t) * (1 - smoothstep(21.8, 22.6, t));
    const lamp = 1 - 0.3 * beat - 0.22 * resetVeil - 0.18 * vanishVeil;
    station.setStoryLamp(lamp);

    return {
      beat,
      resetVeil,
      gone,
      watched,
      litLevel,
      lastLights,
      ghost,
      lamp,
      flameLean: beat,
      lampDim: 1,
      timings,
    };
  }

  function seek(t) {
    // 给验收/跳转用：把连续量收敛到目标，避免暂停时淡入淡出不推进
    for (let i = 0; i < 50; i++) update(t, 0.12);
    update(t, 0);
  }

  return { update, seek, timings };
}
