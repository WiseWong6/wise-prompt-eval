// 样片合成生成器的公共部分：时间换算、素材清单、车道分配、取景表、通用样式
import { GPT62_WORKS } from '../gpt62-works.mjs';
import { FIT, TONE } from './fit-data.mjs';
import { COST } from './cost-data.mjs';

export const FPS = 30;
export const sec = (f) => f / FPS; // GSAP 时间（秒）
// data-start / data-duration 用截断到 5 位的秒数，保证第 f 帧落在 [start, start+duration) 内
export const attr = (f) => (Math.floor((f / FPS) * 1e5) / 1e5).toFixed(5);
export const n = (v) => Number(v.toFixed(4));

export const clipId = (w) =>
  w.slug +
  (w.file === 'index-sol.html'
    ? '@sol'
    : w.file === 'index-sol-high.html'
      ? '@sol-high'
      : w.file === 'index-astra.html'
        ? '@astra'
        : '');
export const byId = new Map(GPT62_WORKS.map((w) => [clipId(w), w]));
export const tierOf = (id) => byId.get(id).tier;
export const isSol = (id) => tierOf(id).startsWith('SOL');
export const tone = (id) => (isSol(id) ? 'sol' : 'astra');
// 标签第二行：模型 + 推理强度 + Token + 耗时，例如 GPT-6.2 Astra Ultra · 6.74M · 1 小时 1 分 03 秒
export const tierLabel = (tier) => 'GPT-6.2 ' + tier.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
// Token 与耗时来自 scripts/showreel/cost-data.mjs（由 scripts/make-cost-data.mjs 从目录数据生成）
export const costLabel = (id) => {
  const c = COST[id];
  if (!c) return '';
  return [c.tokens, c.duration].filter((x) => x && x !== '未记录').join(' · ');
};

// 取景表（fit-data.mjs）：录屏 id → { s, dx, dy }。视频放大 s 倍并平移 (dx, dy)，让主体落在画面中心。
// 表里没有的录屏按原样铺满。
export const fitOf = (id) => FIT[id] || { s: 1, dx: 0, dy: 0 };

// 标签字色（fit-data.mjs）：录屏 id → 'paper'（深色底上用纸白字）或 'ink'（浅色底上用墨色字）
export const toneOf = (id) => TONE[id] || 'paper';

// 标签范围：'worlds' 只有五个世界；'beat' 停留 1 拍以上的满幅世界；'all' 连快切也放
export const LABEL_SCOPE = 'all';
export const labelWanted = (frames) => LABEL_SCOPE === 'all' || (LABEL_SCOPE === 'beat' && frames >= 24);

// 包装层：z-index 写在行内；镜头推拉都以画面中心为原点
export const wrap = (id, clip, inner, { z } = {}) =>
  `<div class="vw" id="${id}"${z ? ` style="z-index: ${z}"` : ''}>${inner}</div>`;

// 缓推（k 倍）与冲击推近（从 from 倍落到 1 倍）
export const push = (sel, t0, frames, k = 1.06) =>
  `    tl.fromTo("${sel}", { scale: 1 }, { scale: ${n(k)}, duration: ${sec(frames)}, ease: "none" }, ${sec(t0)});`;
export const punch = (sel, t0, frames, from = 1.08) =>
  `    tl.fromTo("${sel}", { scale: ${n(from)} }, { scale: 1, duration: ${sec(frames)}, ease: "power2.out" }, ${sec(t0)});`;

// 不重叠的片段共用一条车道
export function lanes(clips) {
  const sorted = [...clips].sort((a, b) => a.start - b.start);
  const ends = [];
  const out = new Map();
  for (const c of sorted) {
    let lane = ends.findIndex((e) => e <= c.start);
    if (lane === -1) {
      lane = ends.length;
      ends.push(0);
    }
    ends[lane] = c.start + c.dur;
    out.set(c.id, lane + 1);
  }
  return out;
}

export const video = (id, clip, start, dur, { mediaStart = 0, track = 1 } = {}) => {
  const f = fitOf(clip);
  const style = f.s === 1 && !f.dx && !f.dy ? '' : ` style="left: ${n(f.dx)}px; top: ${n(f.dy)}px; width: ${n(1920 * f.s)}px; height: ${n(1080 * f.s)}px"`;
  return `<video id="${id}" class="clip" src="assets/clips/${clip}.mp4"${style} muted playsinline data-start="${attr(start)}" data-duration="${attr(dur)}" data-hf-media-start-basis="local"${mediaStart ? ` data-media-start="${mediaStart}"` : ''} data-track-index="${track}"></video>`;
};

// 每个场景文件共用的样式
export const BASE_CSS = `
  @font-face { font-family: "Smiley Sans"; src: url("assets/fonts/SmileySans-Oblique.otf") format("opentype"); font-display: block; }
  #root { position: absolute; inset: 0; overflow: hidden; background: var(--ink);
    --sol: #FF4B14; --astra: #1E3CFF; --ink: #0E0E10; --paper: #F3F0E8;
    font-family: "Smiley Sans", sans-serif; }
  #root * { margin: 0; padding: 0; box-sizing: border-box; }
  .vw { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; transform-origin: 50% 50%; }
  .vw > video, .vw > img { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; object-fit: cover; display: block; }
  .ground { position: absolute; inset: 0; }
  .sol { background: var(--sol); color: var(--ink); }
  .astra { background: var(--astra); color: var(--paper); }
  .paper { background: var(--paper); color: var(--ink); }
  .ink { background: var(--ink); color: var(--paper); }
`;

// 片名：橙色块上的墨色大字，全片统一得意黑（Smiley Sans）；适配 3 位数 "100 TINY WORLDS"
export const CARD_CSS = `
  .card { position: absolute; inset: 0; --shift: 0px; }
  .card .n77 { position: absolute; left: 132px; top: calc(146px + var(--shift)); font-family: "Smiley Sans", sans-serif; font-size: 540px; line-height: 1; color: var(--ink); transform-origin: 50% 60%; }
  .card .w { position: absolute; left: 912px; height: 256px; overflow: hidden; font-family: "Smiley Sans", sans-serif; font-size: 244px; line-height: 256px; color: var(--ink); white-space: nowrap; }
  .card .w > span { display: block; }
  .card .w1 { top: calc(164px + var(--shift)); }
  .card .w2 { top: calc(406px + var(--shift)); }
`;

// 作品上的标签：目录页左上角小字——无底板、无阴影，两行全部统一得意黑
export const LABEL_CSS = `
  .lab { position: absolute; left: 96px; top: 72px; }
  .lab .zh { font-family: "Smiley Sans", sans-serif; font-size: 38px; line-height: 1.15; white-space: nowrap; }
  .lab .tier { margin-top: 8px; font-family: "Smiley Sans", sans-serif; font-size: 28px; line-height: 1.05; letter-spacing: 0.03em; opacity: 0.78; white-space: nowrap; }
  .lab.t-paper { color: var(--paper); }
  .lab.t-ink { color: var(--ink); }
`;
export const label = (id, clip, start, dur, track, z) => {
  const cost = costLabel(clip);
  return `<div id="${id}" class="clip lab t-${toneOf(clip)}"${z ? ` style="z-index: ${z}"` : ''} data-start="${attr(start)}" data-duration="${attr(dur)}" data-track-index="${track}"><div class="zh">${byId.get(clip).zh}</div><div class="tier">${tierLabel(tierOf(clip))}${cost ? ' · ' + cost : ''}</div></div>`;
};

// 镜头推拉、甩镜、条带堆叠是有意越出裁切容器的：在这几个包装层上声明
const relax = (html) =>
  html
    .replace(/class="vw"/g, 'class="vw" data-layout-allow-overflow')
    .replace(/class="stack"/g, 'class="stack" data-layout-allow-overflow')
    .replace(/class="rstack"/g, 'class="rstack" data-layout-allow-overflow')
    .replace(/class="card"/g, 'class="card" data-layout-allow-overflow')
    .replace(/id="wl-band"/g, 'id="wl-band" data-layout-allow-overflow');

export const scene = (id, css, body, script) => `<template>
  <style>${BASE_CSS}${css}
  </style>
  <div id="root" data-composition-id="${id}" data-width="1920" data-height="1080">
${relax(body)}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${script}
    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
