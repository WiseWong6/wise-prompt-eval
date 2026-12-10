#!/usr/bin/env node
// 生成 showreel-gpt62-sol-astra 的 index.html 与 compositions/*.html（全部 timed 元素写死在 HTML 里）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GPT62_WORKS } from './gpt62-works.mjs';
import { attr, clipId } from './showreel/common.mjs';
import { hook, worlds, trio } from './showreel/scenes-a.mjs';
import { grid, wall, GRID36, CENTER, WALL_CENTER_IDX } from './showreel/scenes-c.mjs';
import { stats, drop1, drop2, coda, endcard, opensource, benefits, farewell } from './showreel/scenes-b.mjs';
import { captions } from './showreel/captions.mjs';
import { VO } from './showreel/vo-data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJ = path.resolve(HERE, '../showreel-gpt62-sol-astra');
const INDEX = path.join(PROJ, 'index.html');

// 墙面顺序（10×10 = 100 格）：对应目录全部 100 条独立 GPT-6.2 提示词（剔除 2 件同题次版本，使 100 格互不重复）；
// 第 WALL_CENTER_IDX 格（第 5 行第 5 列正中）是实录开场第 1 镜「晚祷时的修道院」
const DUP_VARIANTS = new Set([
  'railroad-world-voxel@astra',
  'opus-medieval-kingdom@sol-high',
]);
const all = GPT62_WORKS.map(clipId).filter((id) => !DUP_VARIANTS.has(id));
const rest = all.filter((id) => !GRID36.includes(id) && id !== CENTER);
if (all.length !== 100 || rest.length !== 63) throw new Error(`wall pool mismatch: all=${all.length}, rest=${rest.length}`);
let seed = 20261204;
const rnd = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
for (let i = rest.length - 1; i > 0; i--) {
  const j = Math.floor(rnd() * (i + 1));
  [rest[i], rest[j]] = [rest[j], rest[i]];
}
// 把前 36 格放在前排高可见区，正中第 44 格放 CENTER（abbey-at-vespers），其余 63 格填满 10×10 百格墙
const pool99 = [...GRID36, ...rest];
const WALL = [...pool99.slice(0, WALL_CENTER_IDX), CENTER, ...pool99.slice(WALL_CENTER_IDX)];
if (WALL.length !== 100 || WALL[WALL_CENTER_IDX] !== CENTER || new Set(WALL).size !== 100) throw new Error('wall order broken');

fs.mkdirSync(path.join(PROJ, 'compositions'), { recursive: true });
const scenes = {
  hook: hook(),
  worlds: worlds(),
  trio: trio(),
  stats: stats(),
  grid: grid(),
  wall: wall(WALL),
  drop1: drop1(),
  drop2: drop2(),
  coda: coda(),
  endcard: endcard(),
  opensource: opensource(WALL),
  benefits: benefits(WALL),
  farewell: farewell(),
  captions: captions(),
};
for (const [id, html] of Object.entries(scenes)) fs.writeFileSync(path.join(PROJ, 'compositions', id + '.html'), html);

// 场景宿主：本地 0 帧 = 全片帧 start；z-index 决定叠放（全片 60.1 s = 1803 帧，100 TINY WORLDS 1.1× 原生 30fps 真人精修配音版）
const HOSTS = [
  { id: 'hook', start: 0, dur: 138, z: 1, track: 1 },
  { id: 'worlds', start: 132, dur: 180, z: 2, track: 2 },
  { id: 'grid', start: 312, dur: 72, z: 1, track: 1 },
  { id: 'trio', start: 384, dur: 249, z: 1, track: 1 },
  { id: 'stats', start: 633, dur: 171, z: 1, track: 1 },
  { id: 'wall', start: 804, dur: 84, z: 1, track: 1 },
  { id: 'drop1', start: 888, dur: 150, z: 1, track: 1 },
  { id: 'drop2', start: 1038, dur: 195, z: 1, track: 1 },
  { id: 'coda', start: 1233, dur: 84, z: 1, track: 1 },
  { id: 'endcard', start: 1317, dur: 72, z: 1, track: 1 },
  { id: 'opensource', start: 1389, dur: 87, z: 1, track: 1 },
  { id: 'benefits', start: 1476, dur: 222, z: 1, track: 1 },
  { id: 'farewell', start: 1698, dur: 105, z: 10, track: 1 },
  { id: 'captions', start: 0, dur: 1803, z: 20, track: 3, kind: 'captions' },
];
const hosts = HOSTS.map(
  (h) =>
    `      <div id="${h.id}" data-composition-id="${h.id}" data-composition-src="compositions/${h.id}.html" data-start="${attr(h.start)}" data-duration="${attr(h.dur)}" data-track-index="${h.track}" data-track-kind="${h.kind ?? 'graphics'}" data-width="1920" data-height="1080" style="z-index: ${h.z}"></div>`,
).join('\n');

const quote = (v) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
// 纯人声版（按需求移除 BGM 方便自行配乐）；人声在原 +1.4 dB（-12.9 LUFS）基础上再抬高 +2.0 dB（响度提升约 20%，目标约 -11.2 LUFS），
// 限幅器护顶 -0.8 dBTP 防止削波，保持 L=R 零偏差居中双声道。
const VO_CHAIN = quote(
  JSON.stringify({
    version: 1,
    nodes: [
      { type: 'gain', id: 'vo-gain', label: 'Level', params: { gain: 4.0 } },
      { type: 'limiter', id: 'vo-limit', label: 'Ceiling', params: { limit: -0.6 } },
    ],
  }),
);
const audio = VO.map(
  (v) =>
    `      <audio id="${v.id}" class="clip" src="${v.src}" data-start="${v.start}" data-duration="${v.dur}" data-track-index="${v.track}" data-volume="1" data-audio-group="voiceover"></audio>`,
).join('\n');

const index = `<!doctype html>
<html lang="en" data-resolution="landscape">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #0E0E10; }
      #root { position: relative; width: 1920px; height: 1080px; overflow: hidden; }
      #backdrop { position: absolute; inset: 0; background: #0E0E10; }
    </style>
    <script>globalThis.MotionFactories = {};</script>
    <script src="assets/wise-motion/effects/knowledge-video.js"></script>
    <script src="assets/wise-motion/effects/crt-collapse.js"></script>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="60.1" data-width="1920" data-height="1080" data-motion-blur="on">
      <div id="backdrop"></div>
${audio}
${hosts}
      <hf-audio-group id="voiceover" data-label="口播" data-volume="1" data-fx-chain="${VO_CHAIN}"></hf-audio-group>
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
fs.writeFileSync(INDEX, index);
console.log('wrote index.html +', Object.keys(scenes).join(', '));
