// 字幕轨：一条条 timed 文字，叠在全片最上层。只跟口播的句子，爆点段没有字幕。
import { attr, FPS } from './common.mjs';
import { CAPTIONS } from './vo-data.mjs';

export function captions() {
  const rows = CAPTIONS.map(([text, start, end], i) => {
    const id = 'cap-' + String(i + 1).padStart(2, '0');
    const s = Math.round(start * FPS), e = Math.round(end * FPS);
    return `    <div class="clip" id="${id}" data-start="${attr(s)}" data-duration="${attr(e - s)}" data-track-index="1"><div class="cap"><span>${text}</span></div></div>`;
  }).join('\n');
  return `<template>
  <style>
  @font-face { font-family: "Smiley Sans"; src: url("assets/fonts/SmileySans-Oblique.otf") format("opentype"); font-display: block; }
  #root { position: absolute; inset: 0; overflow: visible;
    --ink: #0E0E10; --paper: #F3F0E8; }
  #root * { margin: 0; padding: 0; box-sizing: border-box; }
  .cap { position: absolute; left: 0; width: 1920px; top: 896px; height: 64px; line-height: 64px; text-align: center; overflow: visible; }
  .cap > span { display: inline-block; vertical-align: middle; font-family: "Smiley Sans", sans-serif; font-size: 52px; line-height: 1.1; letter-spacing: 0.02em; color: var(--paper);
    -webkit-text-stroke: 8px var(--ink); paint-order: stroke fill; white-space: nowrap; }
  </style>
  <div id="root" data-composition-id="captions" data-width="1920" data-height="1080">
${rows}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    window.__timelines["captions"] = tl;
  </script>
</template>
`;
}
